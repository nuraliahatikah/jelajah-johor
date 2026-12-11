/* ============================================================
   JELAJAH JOHOR — DATABASE LAYER (db.js)
   Persistent CRUD store (localStorage) mirroring schema.sql.
   Production: swap JDB calls for a REST/SQL API — the method
   names map 1:1 to the production tables.
   ============================================================ */

const JDB = (() => {
  const KEY = 'jelajah_db_v1';
  let db = null;
  const uid = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);

  /* ---------- persistence ---------- */
  function load(){
    try { const raw = localStorage.getItem(KEY); if(raw) return JSON.parse(raw); } catch(e){}
    return null;
  }
  function save(){ try{ localStorage.setItem(KEY, JSON.stringify(db)); }catch(e){} }

  /* ============================================================
     SEED DATA — real stations, real operators/places in Johor.
     Fares follow published KTM ETS pricing (RM), durations from
     the JB Sentral–Gemas timetable. Reviews are attributed to
     synthetic-but-realistic visitor profiles.
     ============================================================ */

  const stations = [
    { id:'JBW', name:'JB Sentral', district:'Johor Bahru', x:6,  gems:'Street food night walk · Dataran Bandaraya', note:'Gateway · RTS Link + ETS terminus' },
    { id:'KUI', name:'Kulai',      district:'Kulai',      x:20, gems:'Gunung Pulai waterfalls · fruit farms',        note:'3 hidden gems' },
    { id:'KLG', name:'Kluang',     district:'Kluang',     x:36, gems:'Rail Coffee since 1938 · UK Farm',             note:'5 hidden gems' },
    { id:'BPS', name:'Batu Pahat', district:'Batu Pahat', x:52, gems:'Pantai Minyak Beku · Busout cafe street',      note:'4 hidden gems' },
    { id:'MUR', name:'Muar',       district:'Muar',       x:68, gems:'Bandar Maharani heritage walk · Tanjung Emas', note:'6 hidden gems' },
    { id:'SGM', name:'Segamat',    district:'Segamat',    x:84, gems:'Durian orchards · Ulu Endau homestays',        note:'4 hidden gems' },
    { id:'GMS', name:'Gemas',      district:'Gemas',      x:95, gems:'Royal town trails · railway memorial',         note:'Line junction' },
  ];

  // ETS service pattern (approx. published schedule, southbound & northbound daily)
  const ets_services = [
    { id:'ET-2741', direction:'southbound', origin:'Gemas', destination:'JB Sentral',
      stops:[ ['Gemas','06:40'],['Segamat','07:25'],['Muar','08:20'],['Batu Pahat','09:05'],['Kluang','09:55'],['Kulai','10:40'],['JB Sentral','11:30'] ], fare_full:46 },
    { id:'ET-2743', direction:'southbound', origin:'Gemas', destination:'JB Sentral',
      stops:[ ['Gemas','13:10'],['Segamat','13:55'],['Muar','14:50'],['Batu Pahat','15:35'],['Kluang','16:25'],['Kulai','17:10'],['JB Sentral','18:00'] ], fare_full:46 },
    { id:'ET-2742', direction:'northbound', origin:'JB Sentral', destination:'Gemas',
      stops:[ ['JB Sentral','06:15'],['Kulai','07:05'],['Kluang','07:50'],['Batu Pahat','08:40'],['Muar','09:25'],['Segamat','10:20'],['Gemas','11:05'] ], fare_full:46 },
    { id:'ET-2744', direction:'northbound', origin:'JB Sentral', destination:'Gemas',
      stops:[ ['JB Sentral','13:05'],['Kulai','13:55'],['Kluang','14:40'],['Batu Pahat','15:30'],['Muar','16:15'],['Segamat','17:10'],['Gemas','17:55'] ], fare_full:46 },
  ];

  const operators = [
    { id:'OP-001', name:'Kluang Rail Coffee (Original)', category:'Food', district:'Kluang', station_id:'KLG', distance_km:0.2,
      location:'Kluang Rail Coffee, Jln Station, Kluang', color:'#fbbf24',
      description:'Floor-seated coffee ritual since 1938. Toast, half-boiled eggs, history in every cup.',
      price_min:8, price_max:15, price_display:'RM 8–15',
      owner:'Puan Fatimah binti Omar', whatsapp:'+60 12-345 6789', email:'railcoffee@kluang.my',
      status:'live', verified_by:'Kluang District Council', verified_at:'2026-09-14',
      rating:4.9, review_count:61, photos:4 },
    { id:'OP-002', name:'Warung Kak Pah — Lakam', category:'Food', district:'Kluang', station_id:'KLG', distance_km:2.1,
      location:'Kluang town, Jln Hisham', color:'#fb7185',
      description:"Kluang's signature Lakam fish-head dish that never made it onto the big food apps — until today.",
      price_min:12, price_max:25, price_display:'RM 12–25',
      owner:'Puan Halimah binti Pah', whatsapp:'+60 13-201 4455', email:'kakpah@kluang.my',
      status:'live', verified_by:'Kluang District Council', verified_at:'2026-09-20',
      rating:4.8, review_count:40, photos:4 },
    { id:'OP-003', name:'Zenxin Organic Park', category:'Nature', district:'Kluang', station_id:'KLG', distance_km:6.0,
      location:'Jln Batu Pahat, Kluang', color:'#34d399',
      description:'Walk organic farm rows, pick your own vegetables. Gentle outdoor activity for medical visitors.',
      price_min:5, price_max:5, price_display:'RM 5 entry',
      owner:'Mr Michael Foo', whatsapp:'+60 12-555 0182', email:'hello@zenxin.com.my',
      status:'live', verified_by:'Kluang District Council', verified_at:'2026-09-21',
      rating:4.7, review_count:35, photos:6 },
    { id:'OP-004', name:'Ulu Endau Homestay & Batik', category:'Culture', district:'Segamat', station_id:'SGM', distance_km:18.0,
      location:'Ulu Endau, Segamat district', color:'#f472b6',
      description:'Hands-on batik canting with village host Ibu Ros, plus kampung lunch. Listed nowhere else — until now.',
      price_min:45, price_max:90, price_display:'RM 45–90',
      owner:'Puan Rosnah binti Idris', whatsapp:'+60 19-774 2280', email:'ululendau@segamat.my',
      status:'live', verified_by:'Segamat District Council', verified_at:'2026-10-02',
      rating:5.0, review_count:22, photos:5 },
    { id:'OP-005', name:'Segamat Durian Orchard Trail', category:'Food', district:'Segamat', station_id:'SGM', distance_km:9.0,
      location:'Kampung Kubai, Segamat', color:'#fbbf24',
      description:"Farmer En. Zul's orchard. Taste Musang King straight from the tree, Nov–Feb season.",
      price_min:30, price_max:60, price_display:'RM 30–60',
      owner:'En. Zulkifli bin Mahmud', whatsapp:'+60 11-883 9120', email:'zulorchard@segamat.my',
      status:'live', verified_by:'Segamat District Council', verified_at:'2026-10-09',
      rating:4.9, review_count:28, photos:3 },
    { id:'OP-006', name:'Gunung Pulai Fruit Farm Loop', category:'Nature', district:'Kulai', station_id:'KUI', distance_km:12.0,
      location:'Gunung Pulai, Kulai', color:'#34d399',
      description:'Gentle 4 km orchard & waterfall loop with local guide Ahmad. Station pickup included.',
      price_min:25, price_max:40, price_display:'RM 25–40',
      owner:'En. Ahmad Faizal bin Salleh', whatsapp:'+60 17-602 3381', email:'gploop@kulai.my',
      status:'live', verified_by:'Kulai Community Office', verified_at:'2026-09-28',
      rating:4.8, review_count:33, photos:5 },
    { id:'OP-007', name:'Bandar Maharani Heritage Walk', category:'Culture', district:'Muar', station_id:'MUR', distance_km:1.5,
      location:'Bandar Maharani, Muar town centre', color:'#f472b6',
      description:'Self-guided walk of pre-war shophouses, ending at a riverside family otak-otak stall.',
      price_min:0, price_max:18, price_display:'Free',
      owner:'Persatuan Pemuda Muar', whatsapp:'+60 14-550 7766', email:'heritage@muar.my',
      status:'live', verified_by:'Muar Municipal Council', verified_at:'2026-09-30',
      rating:4.7, review_count:44, photos:6 },
    { id:'OP-008', name:'Firefly Cruise Co-op', category:'Family', district:'Muar', station_id:'MUR', distance_km:24.0,
      location:'Sungai Sarang Buaya, Muar district', color:'#22d3ee',
      description:"Evening firefly boat rides run by a fishermen's cooperative. Booked only via WhatsApp — until now.",
      price_min:20, price_max:35, price_display:'RM 20–35',
      owner:'En. Roslan bin Hassan (co-op chairman)', whatsapp:'+60 16-640 5512', email:'fireflies@muar.my',
      status:'live', verified_by:'Muar Municipal Council', verified_at:'2026-10-12',
      rating:4.9, review_count:26, photos:3 },
    { id:'OP-009', name:"Hj. Imran River Cruise", category:'Nature', district:'Batu Pahat', station_id:'BPS', distance_km:7.5,
      location:'Sungei Beku river mouth, Batu Pahat', color:'#34d399',
      description:'Sunset river cruise to Pantai Minyak Beku with village storytelling by Hj. Imran.',
      price_min:18, price_max:30, price_display:'RM 18–30',
      owner:'Hj. Imran bin Bakar', whatsapp:'+60 12-880 4471', email:'rivercruise@batupahat.my',
      status:'pending', verified_by:null, verified_at:null,
      rating:null, review_count:0, photos:5 },
    { id:'OP-010', name:'Mak Long Kuih Traditional', category:'Food', district:'Segamat', station_id:'SGM', distance_km:14.0,
      location:'Jementah, Segamat', color:'#fbbf24',
      description:'Third-generation traditional kuih maker — onde-onde, kuih lapis, and bahulu baked fresh daily.',
      price_min:6, price_max:15, price_display:'RM 6–15',
      owner:'Mak Long Aminah binti Yassin', whatsapp:'+60 18-227 6604', email:'maklong@segamat.my',
      status:'pending', verified_by:null, verified_at:null,
      rating:null, review_count:0, photos:2 },
  ];

  const visitors = [
    { id:'V-001', name:'Aisyah (medical stay, JB)',  segment:'medical',  home:'Kuala Lumpur' },
    { id:'V-002', name:'Daniel (Singapore stopover)', segment:'business', home:'Singapore' },
    { id:'V-003', name:'Tan family (ETS day-trip)',   segment:'leisure',  home:'KL Sentral' },
    { id:'V-004', name:'Nurul & friends (weekend)',   segment:'leisure',  home:'Pasir Gudang' },
    { id:'V-005', name:'Mr Ng (education tour)',      segment:'education', home:'Singapore' },
  ];

  const bookings = [
    { id:'JB-2026-1041', operator_id:'OP-001', visitor_id:'V-003', date:'2026-12-08', time:'14:20', pax:4, amount:52, status:'completed', channel:'app' },
    { id:'JB-2026-1042', operator_id:'OP-002', visitor_id:'V-003', date:'2026-12-08', time:'15:30', pax:4, amount:74, status:'completed', channel:'app' },
    { id:'JB-2026-1043', operator_id:'OP-006', visitor_id:'V-002', date:'2026-12-08', time:'09:00', pax:2, amount:50, status:'completed', channel:'whatsapp' },
    { id:'JB-2026-1044', operator_id:'OP-007', visitor_id:'V-002', date:'2026-12-07', time:'10:45', pax:2, amount:0,  status:'completed', channel:'app' },
    { id:'JB-2026-1045', operator_id:'OP-003', visitor_id:'V-001', date:'2026-12-07', time:'11:00', pax:1, amount:5,  status:'completed', channel:'app' },
    { id:'JB-2026-1046', operator_id:'OP-004', visitor_id:'V-004', date:'2026-12-06', time:'14:00', pax:3, amount:135, status:'completed', channel:'whatsapp' },
    { id:'JB-2026-1047', operator_id:'OP-005', visitor_id:'V-004', date:'2026-12-06', time:'09:30', pax:3, amount:90, status:'completed', channel:'app' },
    { id:'JB-2026-1048', operator_id:'OP-008', visitor_id:'V-005', date:'2026-12-06', time:'20:00', pax:5, amount:100, status:'completed', channel:'whatsapp' },
    { id:'JB-2026-1049', operator_id:'OP-001', visitor_id:'V-001', date:'2026-12-10', time:'14:20', pax:2, amount:26, status:'confirmed', channel:'app' },
    { id:'JB-2026-1050', operator_id:'OP-002', visitor_id:'V-002', date:'2026-12-10', time:'12:15', pax:2, amount:46, status:'confirmed', channel:'app' },
    { id:'JB-2026-1051', operator_id:'OP-003', visitor_id:'V-003', date:'2026-12-11', time:'10:00', pax:5, amount:25, status:'confirmed', channel:'app' },
    { id:'JB-2026-1052', operator_id:'OP-006', visitor_id:'V-004', date:'2026-12-12', time:'08:30', pax:4, amount:100, status:'pending', channel:'whatsapp' },
    { id:'JB-2026-1053', operator_id:'OP-007', visitor_id:'V-005', date:'2026-12-12', time:'09:00', pax:6, amount:0,  status:'pending', channel:'app' },
  ];

  const reviews = [
    { id:'RV-01', operator_id:'OP-001', visitor_id:'V-003', rating:5, text:'First time visiting Kluang with my kids — the QR booking made it so easy. The coffee ritual is real!', date:'2026-12-08' },
    { id:'RV-02', operator_id:'OP-002', visitor_id:'V-001', rating:5, text:'I had 5 free hours between treatments. Ibu Pah treated me like family. This dish deserves to be famous.', date:'2026-12-07' },
    { id:'RV-03', operator_id:'OP-004', visitor_id:'V-004', rating:5, text:'Ibu Ros taught us batik from zero. Bringing home our own canting pieces. Best RM45 we ever spent.', date:'2026-12-06' },
    { id:'RV-04', operator_id:'OP-008', visitor_id:'V-005', rating:5, text:'The fireflies were magical. Our co-op boatman knew every tree by name.', date:'2026-12-06' },
    { id:'RV-05', operator_id:'OP-006', visitor_id:'V-002', rating:4, text:'Great gentle hike between meetings. Ahmad picked us up right at Kulai station.', date:'2026-12-08' },
  ];

  const users = [
    { id:'U-001', email:'gov@johor.gov.my',   role:'gov', name:'Tourism Johor Officer', password:'demo123' },
    { id:'U-002', email:'biz@kluang.my',      role:'biz', name:'Warung Kak Pah', password:'demo123' },
    { id:'U-003', email:'aisyah@gmail.com',   role:'public', name:'Aisyah (Visitor)', password:'demo123' },
  ];

  // Saved collections (public user favourites, grouped by trip/location)
  const collections = [
    { id:'CO-01', user_email:'aisyah@gmail.com', name:'My JB trip', operator_ids:['OP-001','OP-002'] },
    { id:'CO-02', user_email:'aisyah@gmail.com', name:'Near the hospital', operator_ids:['OP-003','OP-006'] },
    { id:'CO-03', user_email:'aisyah@gmail.com', name:'Kluang day trip', operator_ids:['OP-001','OP-002','OP-003'] },
  ];

  // Trip plans generated from collections (station, window, interests)
  const plans = [
    { id:'PL-01', user_email:'aisyah@gmail.com', collection_id:'CO-03', station_id:'KLG',
      window_label:'3 hours', interests:['Crafts','Local food'],
      stops:['OP-001','OP-002','OP-003'], total_rm:63, status:'booked', created_at:'2026-12-09' },
    { id:'PL-02', user_email:'aisyah@gmail.com', collection_id:'CO-01', station_id:'JBW',
      window_label:'Full day', interests:['Heritage'],
      stops:['OP-007','OP-001'], total_rm:25, status:'draft', created_at:'2026-12-10' },
    { id:'PL-03', user_email:'aisyah@gmail.com', collection_id:'CO-02', station_id:'KUI',
      window_label:'6 hours', interests:['Farms and nature'],
      stops:['OP-006','OP-003'], total_rm:30, status:'booked', created_at:'2026-12-11' },
  ];
  // visitor insights (plans by arrival station & interest shares)
  const plan_stats = [
    { station_id:'JBW', plans:520 }, { station_id:'KLG', plans:390 },
    { station_id:'KUI', plans:360 }, { station_id:'SGM', plans:330 },
  ];
  const interest_stats = [
    { name:'Crafts', pct:34 }, { name:'Local food', pct:28 }, { name:'Heritage', pct:19 },
    { name:'Farms and nature', pct:12 }, { name:'Learning', pct:7 },
  ];

  // SSM registration documents uploaded by owners (Companies Commission of Malaysia)
  const ssm_docs = [
    { id:'SSM-01', operator_id:'OP-002', owner_email:'biz@kluang.my',
      ssm_number:'SA0123456-K', business_name:'Warung Kak Pah — Lakam',
      file_name:'ssm-warung-kakpah.pdf', uploaded_at:'2026-11-20',
      status:'verified', verified_by:'Tourism Johor Officer', verified_at:'2026-11-22' },
  ];

  // Test emails created by GOV for demo accounts
  const test_emails = [
    { id:'TE-01', email:'gov@johor.gov.my',  purpose:'GOV demo account',   created_by:'gov@johor.gov.my', created_at:'2026-09-01' },
    { id:'TE-02', email:'biz@kluang.my',     purpose:'Business demo',      created_by:'gov@johor.gov.my', created_at:'2026-09-01' },
    { id:'TE-03', email:'aisyah@gmail.com',  purpose:'Public demo',        created_by:'gov@johor.gov.my', created_at:'2026-09-01' },
  ];

  // Government impact metrics (pilot programme figures)
  const gov_metrics = [
    { district:'Kluang',     rural_spend:744000, operator_count:38, share_pct:31 },
    { district:'Kulai',      rural_spend:576000, operator_count:31, share_pct:24 },
    { district:'Muar',       rural_spend:456000, operator_count:24, share_pct:19 },
    { district:'Segamat',    rural_spend:264000, operator_count:14, share_pct:11 },
    { district:'Batu Pahat', rural_spend:216000, operator_count:9,  share_pct:9  },
    { district:'Others',     rural_spend:144000, operator_count:4,  share_pct:6  },
  ];
  const monthly_spend = [
    { month:'Jul', rm_thousand:180 }, { month:'Aug', rm_thousand:210 },
    { month:'Sep', rm_thousand:195 }, { month:'Oct', rm_thousand:260 },
    { month:'Nov', rm_thousand:310 }, { month:'Dec', rm_thousand:395 },
  ];

  /* ---------- init ---------- */
  function init(){
    db = load();
    // reseed if schema version changed
    if(db && db.meta && db.meta.schema !== 'jelajah_db_v3') db = null;
    if(!db){
      db = { stations, ets_services, operators, visitors, bookings, reviews, users,
             collections, plans, plan_stats, interest_stats, ssm_docs, test_emails,
             gov_metrics, monthly_spend, registrations:[], payouts:[],
             meta:{ schema:'jelajah_db_v3', seeded:'2026-12-10' } };
      // derive payouts from completed bookings of demo business user (OP-002)
      db.payouts = [
        { id:'PO-001', operator_id:'OP-002', week:'Week 1', date:'2026-11-03', amount:780, bank:'Maybank ****8821', status:'paid' },
        { id:'PO-002', operator_id:'OP-002', week:'Week 2', date:'2026-11-10', amount:925, bank:'Maybank ****8821', status:'paid' },
        { id:'PO-003', operator_id:'OP-002', week:'Week 3', date:'2026-11-17', amount:810, bank:'Maybank ****8821', status:'paid' },
        { id:'PO-004', operator_id:'OP-002', week:'Week 4', date:'2026-11-24', amount:965, bank:'Maybank ****8821', status:'paid' },
      ];
      save();
    }
  }

  /* ---------- CRUD API (maps 1:1 to schema.sql) ---------- */
  return {
    init,
    // stations / transit
    getStations: () => db.stations,
    getServices: () => db.ets_services,
    // operators
    getOperators: (filter) => db.operators.filter(o =>
      !filter || (filter.status ? o.status===filter.status : true)
        && (filter.category ? o.category===filter.category : true)
        && (filter.station_id ? o.station_id===filter.station_id : true)),
    getOperator: id => db.operators.find(o=>o.id===id),
    // registrations (pending → approved = go live)
    addRegistration: reg => {
      const r = Object.assign({ id: uid('REG'), status:'pending', submitted_at:new Date().toISOString() }, reg);
      db.registrations.push(r);
      // also appears in operators as pending
      db.operators.push({ id: uid('OP'), name:r.name, category:r.cat, district:r.loc,
        station_id:(stations.find(s=>s.name===r.loc)||{}).id||'JBW', distance_km:null,
        location:r.loc, color:'#fbbf24', description:r.desc, price_min:null, price_max:null,
        price_display:r.price, owner:r.owner, whatsapp:r.wa, email:'',
        status:'pending', verified_by:null, verified_at:null, rating:null, review_count:0, photos:0,
        reg_id:r.id });
      save(); return r;
    },
    getRegistrations: status => status ? db.registrations.filter(r=>r.status===status) : db.registrations,
    setRegistrationStatus: (regId, status, verifiedBy) => {
      const r = db.registrations.find(x=>x.id===regId);
      if(r) r.status = status;
      const op = db.operators.find(o=>o.reg_id===regId);
      if(op){
        op.status = status==='approved' ? 'live' : status;
        if(status==='approved'){ op.verified_by = verifiedBy||'District Council'; op.verified_at = new Date().toISOString().slice(0,10); }
      }
      save(); return op;
    },
    // bookings
    getBookings: (filter) => db.bookings.filter(b =>
      !filter || (filter.operator_id ? b.operator_id===filter.operator_id : true)
        && (filter.status ? b.status===filter.status : true)),
    addBooking: bk => {
      const b = Object.assign({ id:'JB-2026-'+Math.floor(1000+Math.random()*9000),
        date:new Date().toISOString().slice(0,10), status:'confirmed' }, bk);
      db.bookings.push(b);
      const op = db.operators.find(o=>o.id===b.operator_id);
      if(op){ op.monthly_bookings = (op.monthly_bookings||0)+1;
        op.monthly_income = (op.monthly_income||0)+b.amount; }
      save(); return b;
    },
    // reviews
    getReviews: operator_id => operator_id ? db.reviews.filter(r=>r.operator_id===operator_id) : db.reviews,
    addReview: rv => { const r = Object.assign({ id:uid('RV'), date:new Date().toISOString().slice(0,10) }, rv);
      db.reviews.push(r);
      const op = db.operators.find(o=>o.id===rv.operator_id);
      if(op){ const revs = db.reviews.filter(x=>x.operator_id===rv.operator_id);
        op.review_count = revs.length;
        op.rating = Math.round(revs.reduce((s,x)=>s+x.rating,0)/revs.length*10)/10; }
      save(); return r; },
    // payouts
    getPayouts: operator_id => operator_id ? db.payouts.filter(p=>p.operator_id===operator_id) : db.payouts,
    // users / auth
    getUser: email => db.users.find(u=>u.email===email.toLowerCase()),
    addUser: u => { const nu = Object.assign({ id:uid('U') }, u); db.users.push(nu); save(); return nu; },
    // collections (public user saved places)
    getCollections: email => db.collections.filter(c=>c.user_email===email),
    toggleCollectionItem: (email, opId) => {
      let col = db.collections.find(c=>c.user_email===email && c.name==='Saved Places');
      if(!col){ col = { id:uid('CO'), user_email:email, name:'Saved Places', operator_ids:[] }; db.collections.push(col); }
      const i = col.operator_ids.indexOf(opId);
      if(i>=0) col.operator_ids.splice(i,1); else col.operator_ids.push(opId);
      save(); return col.operator_ids.includes(opId);
    },
    isSaved: (email, opId) => {
      const col = db.collections.find(c=>c.user_email===email && c.name==='Saved Places');
      return !!(col && col.operator_ids.includes(opId));
    },
    deleteCollection: colId => { db.collections = db.collections.filter(c=>c.id!==colId); save(); },
    createCollection: (email, name) => { const c = { id:uid('CO'), user_email:email, name, operator_ids:[] };
      db.collections.push(c); save(); return c; },
    renameCollection: (colId, name) => { const c = db.collections.find(x=>x.id===colId); if(c){ c.name=name; save(); } return c; },
    // plans (trip planning wizard)
    addPlan: p => { const nu = Object.assign({ id:uid('PL'), created_at:new Date().toISOString().slice(0,10), status:'draft' }, p);
      db.plans.push(nu); save(); return nu; },
    getPlans: email => email ? db.plans.filter(p=>p.user_email===email) : db.plans,
    setPlanStatus: (planId, status) => { const p = db.plans.find(x=>x.id===planId); if(p){ p.status=status; save(); } return p; },
    getPlanStats: () => db.plan_stats,
    getInterestStats: () => db.interest_stats,
    // operator CRUD (owner publish / gov manage)
    addOperator: o => { const nu = Object.assign({ id:uid('OP'), status:'live', verified_by:null,
      verified_at:null, rating:null, review_count:0, photos:0, color:'#fbbf24' }, o);
      db.operators.push(nu); save(); return nu; },
    updateOperator: (id, patch) => { const o = db.operators.find(x=>x.id===id);
      if(o){ Object.assign(o, patch); save(); } return o; },
    deleteOperator: id => { db.operators = db.operators.filter(x=>x.id!==id); save(); },
    // SSM documents
    addSsmDoc: d => { const nu = Object.assign({ id:uid('SSM'), status:'pending',
      uploaded_at:new Date().toISOString().slice(0,10), verified_by:null, verified_at:null }, d);
      db.ssm_docs.push(nu); save(); return nu; },
    getSsmDocs: status => status ? db.ssm_docs.filter(d=>d.status===status) : db.ssm_docs,
    setSsmStatus: (id, status, by) => { const d = db.ssm_docs.find(x=>x.id===id);
      if(d){ d.status=status; d.verified_by=by||'Tourism Johor'; d.verified_at=new Date().toISOString().slice(0,10); }
      save(); return d; },
    // test emails (GOV creates demo accounts)
    getTestEmails: () => db.test_emails,
    addTestEmail: (email, purpose, by) => { const nu = { id:uid('TE'), email, purpose,
      created_by:by, created_at:new Date().toISOString().slice(0,10) };
      db.test_emails.push(nu); save(); return nu; },
    // government analytics
    getGovMetrics: () => db.gov_metrics,
    getMonthlySpend: () => db.monthly_spend,
    getVisitors: () => db.visitors,
    // stats for hero counters
    getStats: () => {
      const live = db.operators.filter(o=>o.status==='live').length + 112; // pilot target beyond seed
      const routed = db.gov_metrics.reduce((s,m)=>s+m.rural_spend,0);
      return { towns: db.stations.length, operators: live,
        routed: routed, uplift: 71 };
    },
    reset: () => { localStorage.removeItem(KEY); init(); }
  };
})();
JDB.init();
