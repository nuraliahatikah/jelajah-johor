# -*- coding: utf-8 -*-
"""Adds registration-account + upgrade-business routes and account-type guards."""
p = 'server/api.ts'
s = open(p, encoding='utf-8').read()

anchor = "  /* owner resubmission must precede the generic create route (both POST /owner/listings/…) */"
assert s.count(anchor) == 1

routes = '''  /** Account-type registration: business (creates linked business profile) or public. */
  if (root === 'auth' && id === 'register-account' && method === 'POST') {
    const b = req.body ?? {};
    const { email, name, password, accountType } = b;
    if (!email || !name || !password || !accountType) return err(400, 'Email, name, password and account type are required.');
    if (accountType !== 'business' && accountType !== 'public') return err(400, 'Account type must be business or public.');
    if (!/\\S+@\\S+\\.\\S+/.test(email)) return err(400, 'Enter a valid email.');
    if (String(password).length < 6) return err(400, 'Password must be at least 6 characters.');
    if (accountType === 'business' && (!b.business?.name || !b.business?.category || !b.business?.district)) {
      return err(400, 'Business name, category and district are required for a Business Account.');
    }
    const res = store.registerAccount({
      email: String(email), name: String(name), phone: b.phone ? String(b.phone) : undefined,
      password: String(password), accountType,
      business: b.business ? {
        name: String(b.business.name), category: String(b.business.category),
        registrationType: b.business.registrationType ? String(b.business.registrationType) : undefined,
        registrationNumber: b.business.registrationNumber ? String(b.business.registrationNumber) : undefined,
        address: b.business.address ? String(b.business.address) : undefined,
        district: String(b.business.district), contactNumber: b.business.contactNumber ? String(b.business.contactNumber) : undefined,
        email: b.business.email ? String(b.business.email) : undefined,
        description: b.business.description ? String(b.business.description) : undefined,
      } : undefined,
    });
    if (!res.ok) {
      if (res.error === 'email_exists') return err(409, 'An account with this email already exists.');
      if (res.error === 'business_fields_required') return err(400, 'Business name, category and district are required.');
      return err(400, 'Registration failed.');
    }
    const token = store.createSession(res.user!.email, res.user!.role);
    store.touchLastLogin(res.user!.email);
    store.audit(res.user!.email, res.user!.role, 'register_account',
      `${res.user!.name} registered a ${accountType} account${res.business ? ' with business ' + res.business.name : ''}`, res.user!.id);
    if (res.business) store.notifyRole('gov', 'ssm', 'New business registered',
      `${res.business.name} (${res.business.district}) registered and awaits SSM submission.`, res.business.id);
    return ok({
      token, user: { email: res.user!.email, name: res.user!.name, role: res.user!.role, accountType },
      business: res.business ? { id: res.business.id, name: res.business.name, ssmVerificationStatus: res.business.ssmVerificationStatus, publicationStatus: res.business.publicationStatus } : null,
    }, 201);
  }
  /** Public user upgrades to a Business Owner (same credentials, new linked business). */
  if (root === 'auth' && id === 'upgrade-business' && method === 'POST') {
    const session = auth(req);
    if (!session) return err(401, 'Login required.');
    const b = req.body ?? {};
    if (!b.business?.name || !b.business?.category || !b.business?.district) {
      return err(400, 'Business name, category and district are required.');
    }
    const res = store.upgradeToBusiness(session.email, {
      name: String(b.business.name), category: String(b.business.category), district: String(b.business.district),
      registrationType: b.business.registrationType ? String(b.business.registrationType) : undefined,
      registrationNumber: b.business.registrationNumber ? String(b.business.registrationNumber) : undefined,
      address: b.business.address ? String(b.business.address) : undefined,
      contactNumber: b.business.contactNumber ? String(b.business.contactNumber) : undefined,
      email: b.business.email ? String(b.business.email) : undefined,
      description: b.business.description ? String(b.business.description) : undefined,
    });
    if (!res.ok) {
      if (res.error === 'already_business') return err(409, 'This account is already a Business Account with a linked business.');
      if (res.error === 'no_user') return err(404, 'Account not found.');
      return err(400, 'Upgrade failed.');
    }
    const user = store.getUser(session.email)!;
    store.audit(session.email, user.role, 'upgrade_business', `Registered business ${res.business!.name}`, res.business!.id);
    store.notifyRole('gov', 'ssm', 'New business registered', `${res.business!.name} (${res.business!.district}) registered and awaits SSM submission.`, res.business!.id);
    return ok({
      user: { email: user.email, name: user.name, role: user.role, accountType: user.accountType },
      business: { id: res.business!.id, name: res.business!.name, ssmVerificationStatus: res.business!.ssmVerificationStatus, publicationStatus: res.business!.publicationStatus },
    });
  }

'''
s = s.replace(anchor, routes + anchor)

# account-type guards on SSM submit + publish
old = """  if (root === 'owner' && id === 'ssm' && action === undefined && method === 'POST') {
    const sess = requireRole(req, ['owner', 'admin']);
    if ('status' in sess) return sess as ApiResponse;
    const b = req.body ?? {};"""
new = """  if (root === 'owner' && id === 'ssm' && action === undefined && method === 'POST') {
    const sess = requireRole(req, ['owner', 'admin']);
    if ('status' in sess) return sess as ApiResponse;
    // account-type guard: only Business Accounts (or admin) may submit business SSM
    const sessUser = store.getUser(sess.email);
    if (sessUser && sessUser.accountType === 'public') return err(403, 'Public accounts cannot submit business SSM applications. Register your business first.');
    const b = req.body ?? {};"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """  if (root === 'owner' && id === 'publish' && method === 'POST') {
    const sess = requireRole(req, ['owner', 'admin']);
    if ('status' in sess) return sess as ApiResponse;
    const operatorId = String(req.body?.operatorId ?? '');"""
new = """  if (root === 'owner' && id === 'publish' && method === 'POST') {
    const sess = requireRole(req, ['owner', 'admin']);
    if ('status' in sess) return sess as ApiResponse;
    const sessUser = store.getUser(sess.email);
    if (sessUser && sessUser.accountType === 'public') return err(403, 'Public accounts cannot publish businesses.');
    const operatorId = String(req.body?.operatorId ?? '');"""
assert s.count(old) == 1
s = s.replace(old, new)

open(p, 'w', encoding='utf-8').write(s)
print('routes + guards inserted')
