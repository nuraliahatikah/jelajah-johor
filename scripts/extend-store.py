#!/usr/bin/env python3
"""Extend server/store.ts with audit log, notifications, user mgmt, transactions."""
import re

s = open('server/store.ts', encoding='utf-8').read()

# extend DB interface
s = s.replace(
    "  sessions: Record<string, { email: string; role: string; exp: number }>;\n  meta: { schema: string; label: string };\n}",
    "  sessions: Record<string, { email: string; role: string; exp: number }>;\n"
    "  auditLogs: import('./types.js').AuditLog[];\n"
    "  notifications: import('./types.js').Notification[];\n"
    "  transactions: import('./types.js').Transaction[];\n"
    "  userStatus: Record<string, 'active' | 'suspended'>;\n"
    "  meta: { schema: string; label: string };\n}")

# replace the empty-collections seed with populated demo data
old_seed = ("    this.db = {\n"
            "      stations, destinations, operators, users,\n"
            "      bookings: [], reviews: [], collections: [], plans: [], sessions: {},\n"
            "      meta: { schema: 'jelajah_v3', label: 'DEMONSTRATION DATASET - seeded sample records, not official statistics' },\n"
            "    };")
new_seed = ('''    const now = new Date().toISOString().slice(0, 10);
    const demoBookings: Booking[] = [
      { id:'BK-DEMO01', operatorId:'OP-001', userEmail:'aisyah@demo.johor', date:'2026-12-08', time:'10:00', pax:4, amount:44, status:'completed' },
      { id:'BK-DEMO02', operatorId:'OP-002', userEmail:'aisyah@demo.johor', date:'2026-12-08', time:'12:00', pax:4, amount:74, status:'completed' },
      { id:'BK-DEMO03', operatorId:'OP-001', userEmail:'visitor1@demo.johor', date:'2026-12-09', time:'10:00', pax:2, amount:22, status:'confirmed' },
      { id:'BK-DEMO04', operatorId:'OP-003', userEmail:'visitor2@demo.johor', date:'2026-12-10', time:'11:00', pax:3, amount:15, status:'completed' },
      { id:'BK-DEMO05', operatorId:'OP-006', userEmail:'aisyah@demo.johor', date:'2026-12-11', time:'08:30', pax:4, amount:100, status:'pending' },
    ];
    const demoReviews: Review[] = [
      { id:'RV-D1', operatorId:'OP-001', userEmail:'aisyah@demo.johor', rating:5, text:'Best coffee in Johor, a real experience!', date:'2026-12-08' },
      { id:'RV-D2', operatorId:'OP-002', userEmail:'aisyah@demo.johor', rating:5, text:'Lakam was incredible - Ibu Pah treated us like family.', date:'2026-12-08' },
    ];
    const demoTx: import('./types.js').Transaction[] = [
      { id:'TR-D1', bookingId:'BK-DEMO01', operatorId:'OP-001', ownerEmail:'owner@demo.johor', amount:44, method:'FPX', status:'completed', createdAt:'2026-12-08' },
      { id:'TR-D2', bookingId:'BK-DEMO02', operatorId:'OP-002', ownerEmail:'owner@demo.johor', amount:74, method:'FPX', status:'completed', createdAt:'2026-12-08' },
      { id:'TR-D3', bookingId:'BK-DEMO04', operatorId:'OP-003', ownerEmail:'owner@demo.johor', amount:15, method:'QR', status:'completed', createdAt:'2026-12-10' },
    ];

    this.db = {
      stations, destinations, operators, users,
      bookings: demoBookings, reviews: demoReviews, collections: [], plans: [], sessions: {},
      auditLogs: [], notifications: [
        { id:'NT-1', targetEmail:'owner@demo.johor', type:'booking', title:'New booking received', message:'BK-DEMO01 - 4 pax at Kluang Rail Coffee', read:false, createdAt: now, recordId:'BK-DEMO01' },
        { id:'NT-2', targetEmail:'gov@demo.johor', type:'verification', title:'2 businesses awaiting verification', message:'Hj. Imran River Cruise and Mak Long Kuih need review', read:false, createdAt: now, recordId:null },
      ],
      transactions: demoTx,
      userStatus: {},
      meta: { schema: 'jelajah_v3', label: 'DEMONSTRATION DATASET - seeded sample records, not official statistics' },
    };''')
if old_seed in s:
    s = s.replace(old_seed, new_seed, 1)
    print('seed replaced')
else:
    print('WARN: seed pattern not found, inserting new methods only')

# add methods before stats()
methods = '''  /* ---------- audit log ---------- */
  audit(userEmail: string, role: string, action: string, description: string, recordId: string | null = null): void {
    this.db.auditLogs.unshift({
      id: `AL-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      userEmail, userRole: role, action, description, recordId,
      createdAt: new Date().toISOString(),
    });
    this.save();
  }
  getAuditLogs(): import('./types.js').AuditLog[] { return this.db.auditLogs; }

  /* ---------- notifications ---------- */
  notify(targetEmail: string, type: import('./types.js').Notification['type'], title: string, message: string, recordId: string | null = null): void {
    this.db.notifications.unshift({
      id: `NT-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      targetEmail, type, title, message, read: false, createdAt: new Date().toISOString(), recordId,
    });
    this.save();
  }
  notifyRole(role: string, type: import('./types.js').Notification['type'], title: string, message: string, recordId: string | null = null): void {
    for (const u of this.db.users.filter(x => x.role === role)) {
      this.notify(u.email, type, title, message, recordId);
    }
  }
  getNotifications(email: string): import('./types.js').Notification[] {
    const role = this.db.users.find(u => u.email === email)?.role;
    return this.db.notifications.filter(n =>
      n.targetEmail === email || (role && n.targetEmail === 'role:' + role));
  }
  markNotificationRead(id: string): void {
    const n = this.db.notifications.find(x => x.id === id);
    if (n) { n.read = true; this.save(); }
  }

  /* ---------- user management (admin) ---------- */
  getAllUsers(): Array<UserRecord & { status: string }> {
    return this.db.users.map(u => ({ ...u, status: this.db.userStatus[u.email] ?? 'active' }));
  }
  setUserStatus(email: string, status: 'active' | 'suspended'): boolean {
    if (!this.getUser(email)) return false;
    this.db.userStatus[email] = status;
    this.save();
    return true;
  }
  updateUserRole(email: string, role: string): boolean {
    const u = this.getUser(email);
    if (!u) return false;
    (u as any).role = role;
    this.save();
    return true;
  }
  deleteUserAccount(email: string): boolean {
    const before = this.db.users.length;
    this.db.users = this.db.users.filter(u => u.email !== email.toLowerCase());
    return this.db.users.length < before;
  }

  /* ---------- transactions (owner revenue) ---------- */
  addTransaction(t: import('./types.js').Transaction): void {
    this.db.transactions.push(t); this.save();
  }
  getTransactions(ownerEmail: string): import('./types.js').Transaction[] {
    return this.db.transactions.filter(t => t.ownerEmail === ownerEmail);
  }
  getOwnerRevenue(ownerEmail: string): { total: number; monthly: Array<{ month: string; amount: number }>; pending: number; completed: number } {
    const tx = this.getTransactions(ownerEmail);
    const total = tx.filter(t => t.status === 'completed').reduce((sum, t) => sum + t.amount, 0);
    const monthlyMap = new Map<string, number>();
    for (const t of tx.filter(x => x.status === 'completed')) {
      const m = t.createdAt.slice(0, 7);
      monthlyMap.set(m, (monthlyMap.get(m) ?? 0) + t.amount);
    }
    return {
      total,
      monthly: [...monthlyMap.entries()].map(([month, amount]) => ({ month, amount })),
      pending: tx.filter(t => t.status === 'pending').reduce((sum, t) => sum + t.amount, 0),
      completed: tx.filter(t => t.status === 'completed').length,
    };
  }

  /* ---------- booking status updates (owner) ---------- */
  setBookingStatus(bookingId: string, status: Booking['status'], actorEmail: string, actorRole: string): Booking | undefined {
    const b = this.db.bookings.find(x => x.id === bookingId);
    if (!b) return undefined;
    const op = this.getOperator(b.operatorId);
    if (actorRole !== 'gov' && actorRole !== 'admin' && op && op.ownerEmail !== actorEmail) return undefined;
    b.status = status;
    this.audit(actorEmail, actorRole, 'booking_' + status, `Booking ${bookingId} -> ${status}`, bookingId);
    this.notify(b.userEmail, 'booking', `Booking ${status}`, `Your booking ${bookingId} is now ${status}.`, bookingId);
    this.save();
    return b;
  }
  getBookingsForOwner(ownerEmail: string): Booking[] {
    const ops = this.db.operators.filter(o => o.ownerEmail === ownerEmail).map(o => o.id);
    return this.db.bookings.filter(b => ops.includes(b.operatorId));
  }

  /* stats for dashboards (grounded in actual records) */'''
s = s.replace("  /* stats for dashboards (grounded in actual records) */", methods, 1)

open('server/store.ts', 'w', encoding='utf-8').write(s)
print('store.ts extended')
