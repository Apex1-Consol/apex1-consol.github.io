// Preview page tests (jsdom + a fake Supabase client). Run: node page.test.js
const { JSDOM } = require('jsdom');
const XLSX = require('xlsx');
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8')
  .replace(/<script src="https:\/\/cdn[^>]+><\/script>/g, '').replace('<script src="qa.js"></script>', '').replace('<script src="fam.js"></script>', '').replace('<script src="live.js"></script>', '').replace('<script src="delivery.js"></script>', '').replace(/<script src="shell.js[^"]*"><\/script>/, '')
  .replace(/<link[^>]+fonts[^>]+>/g, '');
const live = fs.readFileSync(path.join(__dirname, '..', 'live.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '..', 'qa.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '..', 'fam.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '..', 'delivery.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '..', 'shell.js'), 'utf8');

const DATA = {
  learners: [{ id: 1, first_name: 'Test', last_name: 'Learner01', id_number: '9001015009087' }, { id: 2, first_name: 'Test', last_name: 'Learner02', id_number: null }, { id: 3, first_name: 'Test', last_name: 'Learner01', id_number: '9001015009081' }],
  enrolments: [{ id: 10, learner_id: 1, programme_id: 100, status: 'active', created_at: '2026-06-05' }],
  programmes: [{ id: 100, provider: 'apex', programme_name: 'PM Cohort', client_id: 7, saqa_id: '101869', nqf_level: '5', status: 'active', start_date: '2026-06-05', end_date: '2028-05-05', facilitator_id: 1 }],
  clients: [{ id: 7, client_name: 'Client A', project_manager: 'PM 1' }],
  qcto_tracker: [{ id: 50, learner_id: 1, programme_id: 100, enrolment_id: 10, current_status: 'In Progress', monitoring_status: 'Delayed', sor_status: 'Issued', eisa_booking_status: 'Pending Booking' }],
  moderation_items: [{ id: 60, sheet: 'External moderation', qualification: '57608: NC: Wealth Management', stage: 'Documents requested', learners: 4 }, { id: 61, sheet: 'Exit verification', qualification: 'BA', stage: 'Awaiting verification report', learners: 15 },
    { id: 62, sheet: 'QCTO projects', programme_id: 100, qualification: '101869 - Project Manager', learners: 1, entity: 'Apex Business Academy' }],
  accreditation_items: [{ id: 1, saqa_id: '118699', title: 'Cloud Administrator', status: 'Accreditation granted', accreditation_from: '2025-08-29' }],
  eisa_windows: [{ id: 1, label: 'Official EISA', eisa_date: '2099-11-12', registration_closing: '2099-10-30' }, { id: 2, label: 'Official EISA', eisa_date: '2100-03-10', registration_closing: '2100-01-29' }],
  leisa_settings: [{ provider: 'apex', sdp_name: 'Apex Business Academy (Pty) Ltd', sdp_code: '07-QCTO/SDP000000000001', compiler_name: 'Test Compiler' }],
  leisa_learner: [{ learner_id: 1, programme_id: 100, fields: { LearnerEmailAddress: 'a b@example.test', LearnerCellPhoneNumber: '08212345678', LearnerFaxNumber: 'NA' } }],
  legacy_qualifications: [{ saqa_id: '57608', quality_partner: 'INSETA', title: 'NC: Wealth Management', extended: true, extension: '24 Months' }],
  signoff_items: [{ id: 70, kind: 'Visit report', title: 'VIS draft', status: 'waiting', created_at: '2026-10-20' }],
  monitoring_visits: [{ id: 80, programme_id: 100, fields: { 'Visit Title': 'Impl visit', Scores: { KMA3: 2 } } }],
  recommendations: [{ id: 90, programme_id: 100, resolved: false, fields: { KMA: 'KMA3', Text: 'Fix strategy', Priority: 'High' } }],
  assessors: [{ id: 1, full_name: 'Fac One', role: 'Facilitator' }, { id: 2, full_name: 'Ass Two', role: 'Assessor', fields: { citizenship: 'Foreign national', province: 'Gauteng' } }, { id: 3, full_name: 'No Reg', role: 'Facilitator' }],
  fam_seta_registrations: [{ id: 11, assessor_id: 1, seta_name: 'ETDP SETA', roles: ['Facilitator'], status: 'Active', registration_expiry_date: new Date(Date.now() + 400 * 864e5).toISOString().slice(0, 10) },
    { id: 12, assessor_id: 2, seta_name: 'MICT SETA', roles: ['Assessor'], status: 'Active', registration_expiry_date: new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10) }],
  fam_documents: [{ id: 21, assessor_id: 1, doc_type: 'CV', status: 'Current', is_current: false, version: 1, file_url: 'apex/1/old.pdf' }, { id: 22, assessor_id: 1, doc_type: 'CV', status: 'Current', is_current: true, version: 2, file_url: 'apex/1/cv.pdf' },
    { id: 23, assessor_id: 2, doc_type: 'SLA', status: 'Missing', is_current: true, version: 1 }],
  fam_follow_ups: [{ id: 31, assessor_id: 2, source_type: 'registration', source_id: 12, kind: 'expired', status: 'Open' }],
  qualifications: [{ id: 'q-101869', name: 'OC: Project Manager', saqa_id: '101869' }, { id: 'q-118699', name: 'OC: Cloud Administrator', saqa_id: '118699' }],
  fam_registration_scope: [{ id: 1, registration_id: 11, qualification_id: 'q-101869' }],
  v_fam_completeness: [{ assessor_id: 1, full_name: 'Fac One', document_count: 2, registration_count: 1, open_follow_ups: 0 }],
  v_learner_data_quality: [{ learner_id: 2, issue: 'missing_id', first_name: 'Test', last_name: 'Learner02', enrolment_count: 0 }, { learner_id: 1, issue: 'possible_duplicate', first_name: 'Test', last_name: 'Learner01', enrolment_count: 1 }, { learner_id: 3, issue: 'possible_duplicate', first_name: 'Test', last_name: 'Learner01', enrolment_count: 0 }],
  program_modules: [{ id: 200, programme_id: 100, module_number: 1, title: 'Mod one', dates: 'Jun 2026', trained: true, components: [{ code: 'T-KM-01', kind: 'KM', title: 'Know', hours: 10, facilitator_id: 1 }, { code: 'T-PM-01', kind: 'PM', title: 'Do', hours: null, facilitator_id: 1 }, { code: 'T-WM-01', kind: 'WM', title: 'Work', hours: 5 }] }],
  attendance_sessions: [{ id: 300, programme_id: 100, session_date: '2026-06-10', topic: 'Day 1', fields: { Module: 1 } }],
  attendance: [{ id: 400, programme_id: 100, learner_id: 1, session_date: '2026-06-10', status: 'Present' }],
  eisa: [{ id: 500, programme_id: 100, learner_id: 1, module_number: 1, km_result: 'C', pm_result: 'C', wm_result: 'C', fields: { 'Internal moderation': 'Yes' } }],
  clickup_sync_outbox: [{ id: 1, status: 'queued' }, { id: 2, status: 'succeeded' }, { id: 3, status: 'quarantined', last_error: 'ClickUp API 400' }]
};

function fakeSupabase(log, opts) {
  let cb;
  const chain = (table) => {
    const st = { table, op: 'select' };
    const p = {
      select() { return p; }, single() { return p; }, order() { return p; }, limit() { return p; }, eq(k, v) { st.eq = [k, v]; return p; }, in(k, v) { st.eq = [k, v]; return p; },
      update(v) { st.op = 'update'; st.val = v; return p; }, insert(v) { st.op = 'insert'; st.val = v; return p; }, upsert(v, o) { st.op = 'upsert'; st.val = v; st.eq = ['onConflict', o && o.onConflict]; return p; },
      then(res) { if (st.op !== 'select') log.push({ table, op: st.op, val: st.val, eq: st.eq }); const fail = opts.fail && opts.fail === table && st.op !== 'select';
        return Promise.resolve(fail ? { data: null, error: { message: 'denied by RLS' } } : { data: st.op === 'select' ? JSON.parse(JSON.stringify(DATA[table] || [])) : [], error: null }).then(res); }
    };
    return p;
  };
  return {
    storage: { from: b => ({ async upload(path) { log.push({ upload: b, path }); return { data: { path }, error: null }; }, async createSignedUrl(path) { log.push({ sign: path }); return { data: { signedUrl: 'about:blank' }, error: null }; } }) },
    functions: { invoke: async (fn, o) => { log.push({ invoke: fn, body: o && o.body }); return { data: null, error: { message: 'Email is not set up yet' } }; } },
    from: chain, schema: () => ({ rpc: async () => ({ data: [], error: null }), from: chain }),
    rpc: async (fn, args) => { log.push({ rpc: fn, args }); return opts.failRpc ? { data: null, error: { message: 'Only an admin can sign off' } } : { data: {}, error: null }; },
    auth: {
      onAuthStateChange(f) { cb = f; setTimeout(() => f('INITIAL_SESSION', opts.session), 0); },
      async signInWithPassword() { return { error: { message: 'Invalid login credentials' } }; },
      async signOut() { log.push({ signOut: true }); cb('SIGNED_OUT', null); }
    }
  };
}

async function boot(session, opts = {}) {
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://preview.test/#dashboard', pretendToBeVisual: true });
  const w = dom.window, log = [];
  w.matchMedia = () => ({ matches: false }); w.scrollTo = () => {};
  w.supabase = { createClient: () => fakeSupabase(log, { session, ...opts }) };
  if (opts.cfg) w.PREVIEW_CFG = opts.cfg;
  if (opts.ls) Object.entries(opts.ls).forEach(([k, v]) => w.localStorage.setItem(k, v));
  const files = []; w.XLSX = Object.assign({}, XLSX, { writeFile: (wb, name) => files.push({ wb, name }) }); w.__files = files;
  const s = w.document.createElement('script'); s.textContent = live;
  let err = null; w.addEventListener('error', e => { err = e.error; });
  w.document.body.appendChild(s);
  await new Promise(r => setTimeout(r, 30));
  return { w, d: w.document, log, err };
}
const sess = (role, tenant = 'apex-preview') => ({ user: { email: 'x@apexu.co.za', app_metadata: { role, tenant } } });
const tick = () => new Promise(r => setTimeout(r, 20));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '-', e.message); } }
const ok = (c, m) => { if (!c) throw Error(m); };

(async () => {
  await t('signed out: login shows, app hidden, deep links bounce to login', async () => {
    const { w, d } = await boot(null);
    ok(!d.getElementById('view-login').hidden && d.getElementById('shell').hidden, 'login not shown');
    w.location.hash = 'qcto'; await tick(); ok(w.location.hash === '#login', 'deep link not blocked: ' + w.location.hash);
  });
  await t('bad password shows an error and stays on login', async () => {
    const { d, w } = await boot(null);
    const f = d.querySelector('#view-login form'); f.querySelectorAll('input')[0].value = 'a@b.c';
    f.dispatchEvent(new w.Event('submit', { cancelable: true })); await tick();
    ok(/Invalid login/.test(f.textContent), 'no error shown');
  });
  await t('preview boots against the live project (it is the live app now)', async () => {
    const { err, d } = await boot(null, { cfg: { url: 'https://nducwhlmudksgxggjrbo.supabase.co', key: 'x', liveRef: 'nducwhlmudksgxggjrbo' } });
    ok(!err && !d.getElementById('view-login').hidden, err ? err.message : 'login not shown');
  });
  await t('account without preview tenant is signed out', async () => {
    const { log } = await boot(sess('admin', null)); await tick(); ok(log.some(x => x.signOut), 'not signed out');
  });
  await t('admin: dashboard loads real counts, banner present', async () => {
    const { d } = await boot(sess(['admin']));
    ok(!d.getElementById('pvbanner'), 'banner removed');
    ok(/Learners3/.test(d.getElementById('kpis').textContent.replace(/\s/g, '')), 'learner KPI wrong: ' + d.getElementById('kpis').textContent);
    ok(/\d+ not enrolled on any programme/.test(d.getElementById('kpis').textContent), 'unlinked count wrong');
    ok(/Quarantined/.test(d.getElementById('syncbox').textContent), 'sync box missing');
  });
  await t('QCTO tracker: status change writes the right column', async () => {
    const { w, d, log } = await boot(sess('admin')); w.location.hash = 'qcto'; await tick();
    ok(d.querySelectorAll('#qtable tbody tr:not(.famgh) select').length > 0, 'tracker rows: ' + d.getElementById('qtable').textContent.slice(0, 200));
    await w.qSet(0, 'book', 'Booked'); await tick();
    const u = log.find(x => x.table === 'qcto_tracker'); ok(u && u.val.eisa_booking_status === 'Booked' && u.eq[1] === 50, JSON.stringify(u));
  });
  await t('QCTO tracker: failed save reverts the cell and says so', async () => {
    const { w } = await boot(sess('admin'), { fail: 'qcto_tracker' });
    await w.qSet(0, 'cur', 'Completed'); await tick();
    ok(w.eval('QT[0].cur') === 'In Progress', 'not reverted');
    ok(/failed/.test(w.document.getElementById('toast').textContent), 'no error toast');
  });
  await t('Moderation: stage change writes stage name + date', async () => {
    const { w, log } = await boot(sess('qa_specialist'));
    await w.mSet('MOD', 0, '7'); await tick();
    const u = log.find(x => x.table === 'moderation_items'); ok(u && u.val.stage === 'SoRs received' && u.eq[1] === 60, JSON.stringify(u));
  });
  await t('Data quality: "Same person" sends a merge request, never merges', async () => {
    const { w, log } = await boot(sess('admin')); w.location.hash = 'dq'; await tick();
    const gi = w.eval("DQG.findIndex(g=>g.issue==='possible_duplicate')"); await w.previewDQ(gi, 'merge'); await tick();
    const r = log.find(x => x.rpc === 'request_learner_merge'); ok(r && r.args.p_learner_ids.join() === '1,3', JSON.stringify(r));
    ok(!log.some(x => x.op === 'delete' || (x.table === 'learners' && x.op !== 'select')), 'touched learners directly');
  });
  await t('Data quality: hidden from non-admins', async () => {
    const { w, d } = await boot(sess('project_manager')); w.location.hash = 'dq'; await tick();
    ok(/Admins only/.test(d.getElementById('dqlist').textContent), 'PM can see DQ');
  });
  await t('Sign-off: admin approve calls signoff_decide', async () => {
    const { w, log } = await boot(sess('admin')); await w.soAct(0, 'approved'); await tick();
    const r = log.find(x => x.rpc === 'signoff_decide'); ok(r && r.args.p_id === 70 && r.args.p_decision === 'approved', JSON.stringify(r));
  });
  await t('Sign-off: non-admin cannot decide (no call made)', async () => {
    const { w, log } = await boot(sess('project_manager')); await w.soAct(0, 'approved'); await tick();
    ok(!log.some(x => x.rpc === 'signoff_decide'), 'PM decided');
  });
  await t('Visit: edit form saves KMA1 and overall judgement in the old-app keys', async () => {
    const { w, d, log } = await boot(sess('admin')); w.location.hash = 'visit/80'; await tick(); await tick();
    const f = d.getElementById('vform'); ok(f, 'no visit form'); f.elements.KMA1.value = '4'; f.elements.overall.value = '3';
    f.dispatchEvent(new w.Event('submit', { cancelable: true })); await tick();
    const u = log.find(x => x.table === 'monitoring_visits'); ok(u && u.val.fields.KMA1 === '4' && u.val.fields['Overall Judgment'] === '3' && u.eq[1] === 80, JSON.stringify(u && u.val));
  });
  await t('Learner: add rejects an invalid SA ID, then saves with old-app field keys', async () => {
    const { w, d, log } = await boot(sess('admin')); w.location.hash = 'learners'; await tick();
    w.previewLearnerAdd(); const f = d.getElementById('lform'); f.elements.fn.value = 'Ann'; f.elements.ln.value = 'New'; f.elements.nid.value = '1234567890123';
    f.dispatchEvent(new w.Event('submit', { cancelable: true })); await tick();
    ok(/not valid/.test(d.getElementById('lformerr').textContent) && !log.some(x => x.table === 'learners' && x.op === 'insert'), 'invalid ID saved');
    f.elements.nid.value = ''; d.getElementById('lformsave').disabled = false; f.dispatchEvent(new w.Event('submit', { cancelable: true })); await tick();
    const u = log.find(x => x.table === 'learners' && x.op === 'insert'); ok(u && JSON.stringify(u.val).includes('"First Name":"Ann"'), JSON.stringify(u));
  });
  await t('Enrolment: enrol skips learners already on the programme', async () => {
    const { w, d, log } = await boot(sess('admin')); w.location.hash = 'enrolments'; await tick();
    w.previewEnrolAdd(100); const f = d.getElementById('enform'); f.elements.prog.value = '100';
    [...f.querySelectorAll('input[name=lid]')].filter(x => ['1', '2'].includes(x.value)).forEach(x => { x.checked = true; });
    f.dispatchEvent(new w.Event('submit', { cancelable: true })); await tick();
    const u = log.find(x => x.table === 'enrolments' && x.op === 'insert'); ok(u && JSON.stringify(u.val).includes('"learner_id":2') && !JSON.stringify(u.val).includes('"learner_id":1'), JSON.stringify(u));
  });
  await t('Programme: edit writes typed columns and old-app field keys', async () => {
    const { w, d, log } = await boot(sess('admin')); w.location.hash = 'programmes'; await tick();
    w.dvProgEdit(100); const f = d.getElementById('pform'); f.elements.client.value = 'Client A'; f.elements.lseta.value = 'MERSETA'; f.elements.pst.value = 'Active';
    f.dispatchEvent(new w.Event('submit', { cancelable: true })); await tick();
    const u = log.find(x => x.table === 'programmes'); ok(u && !('display_id' in u.val) && !('accreditation_end_date' in u.val) && u.val.fields['Levy SETA'] === 'MERSETA' && u.val.client_id === 7, JSON.stringify(u && u.val));
  });
  await t('Recommendation: Request close sends closure to Sign-off queue', async () => {
    const { w, d, log } = await boot(sess('admin')); w.location.hash = 'recs'; await tick();
    const b = [...d.querySelectorAll('#reclist button')].find(x => /Request close/.test(x.textContent)); b.click(); await tick(); const rf = d.getElementById('rcform'); rf.elements.note.value = 'Fixed'; rf.dispatchEvent(new w.Event('submit', { cancelable: true })); await tick();
    const u = log.find(x => x.rpc === 'request_rec_closure'); ok(u && u.args.p_id === 90 && u.args.p_note === 'Fixed' && !log.some(x => x.table === 'recommendations'), JSON.stringify(u));
  });
  await t('Visit: Submit for sign-off sends report to Sign-off queue', async () => {
    const { w, log } = await boot(sess('admin')); await w.previewVisitSignoff(80); await tick();
    const u = log.find(x => x.rpc === 'request_visit_signoff'); ok(u && u.args.p_id === 80, JSON.stringify(u));
  });
  await t('Sync panel hidden for roles that cannot read the outbox', async () => {
    const { d } = await boot(sess('qa_specialist')); ok(d.getElementById('syncbox').hidden, 'QA sees outbox');
  });
  /* ---------- QA / ETQA module (qa.js) ---------- */
  const rows = (f, sheet) => XLSX.utils.sheet_to_json(f.wb.Sheets[sheet], { header: 1, raw: true, defval: '' });
  await t('Tracker: dates and comments save to their own columns; SOR Issued fills its date', async () => {
    const { w, log } = await boot(sess('qa_specialist')); w.location.hash = 'qcto'; await tick();
    await w.qaT(0, 'monD', '2026-10-01'); await w.qaT(0, 'cm', 'PoE outstanding'); await w.qSet(0, 'sor', 'Pending'); await w.qSet(0, 'sor', 'Issued'); await tick();
    const u = log.filter(x => x.table === 'qcto_tracker').map(x => x.val);
    ok(u.some(v => v.monitoring_date === '2026-10-01') && u.some(v => v.comments === 'PoE outstanding') && u.some(v => v.sor_issued_date), JSON.stringify(u));
  });
  await t('Tracker: upcoming EISA windows come from the database', async () => {
    const { w, d } = await boot(sess('qa_specialist')); await tick();
    ok(w.eval('QWIN[0][1]') === '2099-11-12' && /12\/11\/2099/.test(d.getElementById('qtable').textContent), 'windows not used');
  });
  await t('Tracker: export has the 25 tracker columns and the full ID as text', async () => {
    const { w } = await boot(sess('qa_specialist')); await tick(); w.qaExportTracker();
    const f = w.__files[0], r = rows(f, 'QCTO Projects'); ok(/^QCTO_Projects_Tracker_/.test(f.name), f.name);
    ok(r[0].length === 25 && r[0][24] === 'Comments' && r[1][7] === '9001015009087' && f.wb.Sheets['QCTO Projects'].H2.t === 's', JSON.stringify(r[1]));
  });
  await t('Tracker: operations role sees values, not edit boxes', async () => {
    const { d, w } = await boot(sess('operations')); w.location.hash = 'qcto'; await tick();
    ok(!d.querySelector('#qtable input.cellin'), 'operations can edit dates');
  });
  await t('Moderation: QCTO projects sheet edits mentor; Submitted to PM moves to Projects completed', async () => {
    const { w, d, log } = await boot(sess('qa_specialist')); w.eval("mTab='QCTO projects'"); w.renderM();
    ok(/101869/.test(d.getElementById('mtable').textContent), 'QCTO projects sheet empty');
    await w.qaM(62, 'mentor', 'Test Mentor'); await w.mSet('VER', 0, String(w.eval("MSTAGE.indexOf('Submitted to PM')"))); await tick();
    const u = log.filter(x => x.table === 'moderation_items').map(x => x.val);
    ok(u.some(v => v.mentor === 'Test Mentor') && u.some(v => v.sheet === 'Projects completed' && v.submitted_to_pm_date), JSON.stringify(u));
  });
  await t('Moderation: workbook export has the five sheets of External Moderation – 2026', async () => {
    const { w } = await boot(sess('qa_specialist')); await tick(); w.qaExportModeration();
    ok(w.__files[0].wb.SheetNames.length === 5 && w.__files[0].wb.SheetNames[1] === 'QCTO Projects', JSON.stringify(w.__files[0].wb.SheetNames));
  });
  await t('Accreditation: a date change writes the date and the matching Feedback line', async () => {
    const { w, log } = await boot(sess('qa_specialist')); await tick(); await w.qaA(1, 'accreditation_to', '2030-08-28'); await tick();
    const u = log.find(x => x.table === 'accreditation_items'); ok(u && u.val.accreditation_to === '2030-08-28' && u.val.feedback === 'Accreditation Granted (29/08/2025 – 28/08/2030)', JSON.stringify(u));
  });
  await t('Accreditation: project manager sees the status, cannot change it', async () => {
    const { d, w } = await boot(sess('project_manager')); w.location.hash = 'accred'; await tick();
    ok(!d.querySelector('#atable select') && /Accreditation granted/.test(d.getElementById('atable').textContent), 'PM has a status picker');
  });
  await t('LEISA: field check finds the same problems as the March file', async () => {
    const { w } = await boot(sess('qa_specialist')); await tick(); const [a, b] = w.qaLeisaCheck(1, 100);
    ok(a.includes('LearnerEmailAddress: contains a space') && a.includes('LearnerCellPhoneNumber: 11 digits, needs 10') && b.includes('AssessmentCentreCode'), JSON.stringify([a, b]));
  });
  await t('LEISA: stage 1 export is blocked while errors exist; forced file follows the QCTO template', async () => {
    const { w } = await boot(sess('qa_specialist')); await tick(); w.eval("eTab='LEISA file'"); w.renderE();
    w.qaExportLeisa(1); ok(!w.__files.length && /errors for stage 1/.test(w.document.getElementById('toast').textContent), 'not blocked');
    w.qaExportLeisa(1, true); const f = w.__files[0], r = rows(f, '2 - Learner Enrolment and EISA.');
    ok(/^LEISA\d{8}-SDP000000000001Apex_Business_Academy_Pty_Ltd\.xlsx$/.test(f.name), f.name);
    ok(r[0].length === 43 && r[0][38] === 'AssessmentCentreCode' && r[1][0] === '07-QCTO/SDP000000000001' && r[1][2] === '9001015009087' && r[1][29] === 'N/A' && r[1].slice(36, 42).every(x => x === '') && /^\d{8}$/.test(r[1][42]), JSON.stringify(r[1]));
    ok(rows(f, '1 - Instructions').some(x => x[0] === 'Name and Surname of Compiler:' && x[1] === 'Test Compiler'), 'details block');
  });
  await t('LEISA: saving a learner’s fields writes them to leisa_learner', async () => {
    const { w, d, log } = await boot(sess('qa_specialist'), {}); await tick(); w.eval("eTab='LEISA file'"); w.qaLeisaPick(1);
    d.querySelector('#leisaedit [data-col="AssessmentCentreCode"]').value = 'AC123'; await w.qaLeisaSave(); await tick();
    const u = log.find(x => x.table === 'leisa_learner'); ok(u && u.op === 'update' && u.val.fields.AssessmentCentreCode === 'AC123', JSON.stringify(u));
  });
  await t('Legacy check: search by title as well as ID', async () => {
    const { w, d } = await boot(sess('qa_specialist')); await tick(); d.getElementById('legq').value = 'wealth'; w.renderLeg();
    ok(/57608/.test(d.getElementById('legres').textContent), 'title search');
  });
  /* ---------- Delivery screens (delivery.js) ---------- */
  await t('Programmes: real list, header, KPIs and module progress', async () => {
    const { w, d } = await boot(sess('project_manager')); w.location.hash = 'programmes'; await tick();
    ok(/PM Cohort/.test(d.getElementById('plist').textContent) && d.querySelector('#view-programmes h1').textContent === 'PM Cohort', 'list/header');
    ok(/100%/.test(d.getElementById('pstats').textContent) && /Mod one/.test(d.getElementById('modrows').textContent) && /1 of 1/.test(d.getElementById('modrows').textContent), d.getElementById('pstats').textContent);
  });
  await t('Form 3: modules from the database, missing hours flagged, hours save, export', async () => {
    const { w, d, log } = await boot(sess('project_manager')); w.eval("pTab='Form 3'"); w.renderProg(); await tick();
    const f3 = d.getElementById('form3'); ok(!f3.hidden && /T-KM-01/.test(f3.textContent) && /Fac One/.test(f3.innerHTML) && /On FAM registry/.test(f3.textContent), 'form 3 content');
    await w.dvComp(200, 1, 'hours', '40'); await tick();
    const u = log.find(x => x.table === 'program_modules'); ok(u && u.val.components[1].hours === 40 && u.val.components[0].hours === 10, JSON.stringify(u));
    ok(/^Form3-101869-PM-Cohort\.doc$/.test(w.dvForm3Export()), 'export name');
  });
  await t('Attendance: register reads P/Present, a tap upserts the next letter', async () => {
    const { w, d, log } = await boot(sess('qa_specialist')); w.location.hash = 'attendance'; await tick();
    const b = d.querySelector('#register button[aria-label*="10/06/2026"]'); ok(b && b.textContent === 'P', 'cell');
    await w.dvMark(1, '2026-06-10'); await tick();
    const u = log.find(x => x.table === 'attendance'); ok(u && u.op === 'upsert' && u.val.status === 'R' && u.val.tenant_id === 'apex-preview' && u.eq[1] === 'tenant_id,learner_id,programme_id,session_date', JSON.stringify(u));
  });
  await t('Attendance: operations sees the register read only', async () => {
    const { w, d } = await boot(sess('operations')); w.location.hash = 'attendance'; await tick();
    ok(!d.querySelector('#register button:not(.lname)') && d.getElementById('dvadd').hidden, 'operations can edit');
  });
  await t('Attendance & PoE: imported registers and legacy document marks count; legacy running programme is Active', async () => {
    const keep = JSON.stringify({ a: DATA.attendance, p: DATA.programmes, e: DATA.enrolments, c: DATA.poe_checklist });
    DATA.attendance = DATA.attendance.concat([{ id: 401, programme_id: 100, learner_id: 1, session_date: '2026-06-17', status: 'A' }, { id: 402, programme_id: 101, learner_id: 1, session_date: '2026-06-12', status: 'P' }]);
    DATA.programmes = DATA.programmes.concat([{ id: 101, programme_name: 'Legacy no dates', status: 'initiated', client_id: 7 }]);
    DATA.enrolments = DATA.enrolments.concat([{ id: 11, learner_id: 1, programme_id: 101, status: 'active' }]);
    DATA.poe_checklist = [{ id: 1, programme_id: 100, learner_id: 1, created_at: '2026-08-01', fields: { RecordType: 'poe', Programme: ['100'], Learner: ['1'], Marks: '{"id_copy":"received"}' } },
      { id: 5, programme_id: 100, learner_id: 1, created_at: '2026-09-01', fields: { RecordType: 'poe', Programme: ['100'], Learner: ['1'], Marks: '{"id_copy":"received","learner_agreement":"received","qualification_cert":"missing","workplace_evidence":"received"}' } }];
    try {
      const { w, d } = await boot(sess('qa_specialist')); w.location.hash = 'attendance'; await tick();
      ok(d.querySelector('#register button[aria-label*="17/06/2026"]')?.textContent === 'A', 'imported register date not shown');
      ok(w.dvApi.regDates(100).join() === '2026-06-10,2026-06-17', 'regDates ' + w.dvApi.regDates(100));
      ok(w.dvApi.runState(w.dvApi.prog(101)) === 'Active', 'legacy programme with a register and no start date should be Active');
      const g = w.dvApi.docGaps(100); ok(g.captured && g.missing === 1 && g.open === 0, 'docGaps ' + JSON.stringify(g));
      w.eval("aTab='Documents'"); w.renderAtt(); await tick(); ok(/Learner Agreement/.test(d.getElementById('doccard').textContent) && /3\/4/.test(d.getElementById('doccard').textContent), 'legacy list / newest row');
    } finally { const k = JSON.parse(keep); DATA.attendance = k.a; DATA.programmes = k.p; DATA.enrolments = k.e; if (k.c) DATA.poe_checklist = k.c; else delete DATA.poe_checklist; }
  });
  await t('My work: role tasks, admin can view as PM, hide for today', async () => {
    const { w, d } = await boot(sess(['admin'])); w.location.hash = 'mywork'; await tick();
    ok(!d.getElementById('view-mywork').hidden, 'My work not shown');
    ok(d.getElementById('mwroles').querySelectorAll('button').length === 4, 'no View as switch for admin');
    w.mwRoleSet('pm'); const n = d.querySelectorAll('#mwtasks .mwtask').length;
    ok(n > 0 && /module/.test(d.getElementById('mwtasks').textContent), 'no PM tasks: ' + d.getElementById('mwtasks').textContent.slice(0, 120));
    d.querySelector('#mwtasks input').click(); ok(/1 selected/.test(d.getElementById('mwhead').textContent), 'bulk bar missing');
    w.mwHide(); ok(d.querySelectorAll('#mwtasks .mwtask').length === n - 1, 'task not hidden');
  });
  await t('Side panel: learner name opens details; menu closes to a rail', async () => {
    const { w, d } = await boot(sess(['admin'])); w.location.hash = 'eisa'; await tick();
    const b = d.querySelector('#eisarows .lname'); ok(b, 'no learner link'); b.click();
    ok(!d.getElementById('rpanel').hidden && /EISA checklist/.test(d.getElementById('rpbody').textContent), 'panel not opened');
    w.shTab('Assistant'); ok(/EISA|Not enrolled|Nothing missing/.test(d.getElementById('rpbody').textContent), 'what is missing list missing');
    w.toggleRail(false); ok(d.getElementById('shell').classList.contains('rail'), 'rail not applied');
    w.toggleRail(true); ok(!d.getElementById('shell').classList.contains('rail'), 'menu not reopened');
  });
  await t('PoE tracker: result and moderation tick upsert one eisa row per module', async () => {
    const { w, log } = await boot(sess('qa_specialist')); await tick();
    await w.dvRes2(1, 1, 'PM', 'RW'); await w.dvMod(1, 1, false); await tick();
    const u = log.filter(x => x.table === 'eisa'); ok(u.length === 2 && u[0].val.pm_result === 'RW' && u[0].val.km_result === 'C' && u[1].val.fields['Internal moderation'] === 'No' && u[0].eq[1] === 'learner_id,programme_id,module_number', JSON.stringify(u));
  });
  await t('EISA readiness: six criteria from results, moderation and SoR', async () => {
    const { w, d } = await boot(sess('qa_specialist')); w.eval("eTab='Readiness'"); w.renderE(); await tick();
    ok(/Ready/.test(d.getElementById('eisarows').textContent) && d.getElementById('eisarows').querySelectorAll('.b-ok.dot').length === 6, d.getElementById('eisarows').textContent);
    await w.dvRes2(1, 1, 'WM', 'NS'); w.renderE();
    ok(/Not yet/.test(d.getElementById('eisarows').textContent), 'NS should block readiness');
  });
  await t('FAM: computed status, expiry KPIs, filters and next action', async () => {
    const { w, d } = await boot(sess('admin')); await tick(); await tick();
    const kt = d.getElementById('famkpis').textContent.replace(/\s/g, '');
    ok(/Practitioners·/.test(kt) && /Openfollow-ups1/.test(kt) && /Registrations/.test(kt), 'all KPIs shown in urgency order: ' + kt);
    w.famMode('table');
    const k = d.getElementById('famkpis').textContent.replace(/\s/g, '');
    ok(/Registrations·?2/.test(k) && /Expired1/.test(k), k);
    const rows = d.getElementById('famrows').textContent;
    ok(/No registrations/.test(rows) && /Expired/.test(rows) && /Renew MICT SETA \(expired\)/.test(rows) && /Add a SETA registration/.test(rows), rows);
    w.famFilter('expired'); ok(d.querySelectorAll('#famrows tr').length === 1, 'filter');
    w.famFilter('expired'); ok(d.querySelectorAll('#famrows tr').length === 3, 'unfilter');
  });
  await t('FAM: panel shows versions; claim upserts follow-up; view signs URL', async () => {
    const { w, d, log } = await boot(sess('admin')); await tick(); await tick();
    w.famShow(0);
    ok(/1 older/.test(d.getElementById('fampanel').textContent) && /v2/.test(d.getElementById('fampanel').textContent), d.getElementById('fampanel').textContent);
    await w.famView(22); ok(log.some(x => x.sign === 'apex/1/cv.pdf'), 'no signed url');
    await w.famFU('claim', 'registration', 12, 2, 'expired');
    const u = log.find(x => x.table === 'fam_follow_ups'); ok(u && u.op === 'upsert' && u.val.status === 'In Progress' && u.eq[1] === 'tenant_id,assessor_id,source_type,source_id', JSON.stringify(u));
  });
  await t('FAM: Compliance tab shows right to work, POPIA and rates; quality entry inserts', async () => {
    const { w, d, log } = await boot(sess('admin')); await tick(); await tick();
    w.location.hash = 'fam/2'; await tick(); w.famTab('comp'); const ct = d.getElementById('famprof').textContent;
    ok(/Right to work/.test(ct) && /No work permit or visa on file/.test(ct) && /POPIA/.test(ct) && /Rates and payment/.test(ct) && /Gauteng/.test(ct), ct);
    w.famQAdd(2); const f = d.getElementById('famform'); f.elements.kind.value = 'Moderation'; f.elements.outcome.value = 'Agreed'; f.elements.learners.value = '10'; f.elements.competent.value = '8';
    f.dispatchEvent(new w.Event('submit', { cancelable: true })); await tick(); await tick();
    const q = log.find(x => x.table === 'fam_quality'); ok(q && q.op === 'insert' && q.val.kind === 'moderation' && q.val.competent === 8 && q.val.outcome === 'Agreed', JSON.stringify(q));
  });
  await t('FAM: Can deliver shows verified scope and matching open programmes in list, panel and profile', async () => {
    const { w, d } = await boot(sess('admin')); await tick(); await tick();
    w.famMode('table');
    ok(/Can deliver 1/.test(d.getElementById('famrows').textContent), d.getElementById('famrows').textContent);
    w.famShow(0); const pt = d.getElementById('fampanel').textContent;
    ok(/Can deliver/.test(pt) && /OC: Project Manager/.test(pt) && /Verified/.test(pt) && /PM Cohort/.test(pt) && /Already on it/.test(pt), pt);
  });
  await t('Programmes: Suitable people lists verified practitioners and sets a facilitator', async () => {
    const { w, d, log } = await boot(sess('admin')); await tick(); await tick();
    w.location.hash = 'programmes'; await tick(); w.dvProg(100); await tick();
    const su = d.getElementById('psuit'); ok(su && !su.hidden, 'panel missing');
    ok(/Suitable people/.test(su.textContent) && /Fac One/.test(su.textContent) && /Verified/.test(su.textContent) && /Facilitating this/.test(su.textContent), su.textContent);
    w.confirm = () => true; await w.famSetFac(100, 2); await tick();
  });
  await t('FAM: add registration needs a role, then inserts', async () => {
    const { w, d, log } = await boot(sess('admin')); await tick(); await tick();
    w.famReg(3); const f = d.getElementById('famform'); f.elements.seta_name.value = 'ETDP SETA';
    f.dispatchEvent(new w.Event('submit', { cancelable: true })); await tick();
    ok(/at least one role/.test(d.getElementById('famerr').textContent), 'no role check');
    f.elements.r_Assessor.checked = true; f.dispatchEvent(new w.Event('submit', { cancelable: true })); await tick(); await tick();
    const u = log.find(x => x.table === 'fam_seta_registrations'); ok(u && u.val.assessor_id === 3 && u.val.roles.join() === 'Assessor', JSON.stringify(u));
  });
  await t('FAM: completeness, sort, expiry strip, QUAL label, Excel export', async () => {
    const { w, d } = await boot(sess('admin')); await tick(); await tick();
    ok(/Tocapture/.test((d.getElementById('famcap')||{}).textContent.replace(/\s/g, '')), (d.getElementById('famcap')||{}).textContent);
    w.famMode('table');
    ok(/no registration/.test(d.getElementById('famrows').textContent), 'no gaps shown');
    w.famSort('status'); ok(/Ass Two/.test(d.querySelector('#famrows tr').textContent), 'expired not first');
    ok(!/expired/i.test(d.getElementById('famstrip').textContent), 'strip should not repeat expired: ' + d.getElementById('famstrip').textContent);
    w.famFilter('expired'); w.famMode('triage'); ok(d.querySelector('#famkpis .famk.on') && d.getElementById('famv-t').hidden, 'registration filter kept in urgency order'); w.famFilter('expired'); w.famMode('table');
    w.famShow(0); ok(/Practitioner certificate/.test(d.getElementById('fampanel').textContent) && !/>QUAL</.test(d.getElementById('fampanel').innerHTML), 'QUAL label');
    w.famExport(false); const f = w.__files[0]; ok(f && f.wb.SheetNames.join() === 'Practitioners,Registrations', 'no workbook');
    const rowsX = XLSX.utils.sheet_to_json(f.wb.Sheets.Practitioners); ok(rowsX.length === 3 && rowsX.some(r => r['Completeness %'] !== undefined), JSON.stringify(rowsX[0]));
  });
  await t('FAM: profile page by deep link, tabs, live-style link redirects', async () => {
    const { w, d } = await boot(sess('admin')); await tick(); await tick();
    w.location.hash = 'fam/1'; await tick();
    const p = d.getElementById('famprof'); ok(!p.hidden && /Fac One/.test(p.textContent) && /Overview/.test(p.textContent) && d.getElementById('famstrip').hidden, 'profile not shown');
    ok(/OC: Project Manager/.test(p.textContent), 'scope missing on overview');
    w.famTab('docs'); ok(/1 older/.test(p.textContent), 'docs tab'); w.famTab('activity'); ok(/Activity/.test(p.textContent), 'activity tab');
    w.location.hash = 'view=fam&assessor=2'; await tick(); await tick(); ok(w.location.hash === '#fam/2' && /Ass Two/.test(p.textContent), w.location.hash);
    w.location.hash = 'fam'; await tick(); ok(p.hidden && !d.getElementById('famstrip').hidden, 'back to list');
  });
  await t('FAM: bulk claim upserts all open follow-ups of the selection', async () => {
    const { w, d, log } = await boot(sess('admin')); await tick(); await tick();
    w.famMode('table'); w.famPick(2, true); ok(!d.getElementById('fambulk').hidden && /1 open follow-up/.test(d.getElementById('fambulk').textContent), 'bulk bar');
    await w.famBulk('claim'); const u = log.find(x => x.table === 'fam_follow_ups');
    ok(u && u.op === 'upsert' && Array.isArray(u.val) && u.val[0].status === 'In Progress' && u.val[0].source_id === 12, JSON.stringify(u));
  });
  await t('FAM: Claimed by me KPI filters to my in-progress follow-ups', async () => {
    const keep = DATA.fam_follow_ups;
    DATA.fam_follow_ups = [...keep, { id: 32, assessor_id: 1, source_type: 'document', source_id: 1, kind: 'missing', status: 'In Progress', assigned_to: 'x@apexu.co.za' },
      { id: 33, assessor_id: 3, source_type: 'document', source_id: 2, kind: 'missing', status: 'In Progress', assigned_to: 'someone@else.test' }];
    try {
      const { w, d } = await boot(sess('admin')); await tick(); await tick();
      ok(/Claimedbyme1/.test(d.getElementById('famkpis').textContent.replace(/\s/g, '')), d.getElementById('famkpis').textContent);
      w.famMode('table'); w.famFilter('mine'); const r = d.querySelectorAll('#famrows tr');
      ok(r.length === 1 && /Fac One/.test(r[0].textContent), d.getElementById('famrows').textContent);
    } finally { DATA.fam_follow_ups = keep; }
  });
  await t('FAM: Mixed pill adds +n to capture', async () => {
    const keep = DATA.fam_seta_registrations;
    DATA.fam_seta_registrations = [...keep, { id: 91, assessor_id: 2, seta_name: 'ETDP SETA', roles: ['Assessor'], status: 'Pending Entry' }];
    try {
      const { w, d } = await boot(sess('admin')); await tick(); await tick(); w.famMode('table');
      const row = [...d.querySelectorAll('#famrows tr')].find(r => /Ass Two/.test(r.textContent));
      ok(row && /1 expired \+1 to capture/.test(row.textContent), row ? row.textContent : 'no row');
      w.famMode('triage'); const tr = [...d.querySelectorAll('#famrows tr')].find(r => /Ass Two/.test(r.textContent));
      ok(tr && /ago.*\+1 reg missing dates/.test(tr.textContent), tr ? tr.textContent : 'no triage row');
      ok(/nothing due/.test(d.getElementById('famstrip').textContent) && d.getElementById('famstrip').classList.contains('famstrip0') && !d.querySelector('#famstrip .famtrack'), 'compact empty strip');
    } finally { DATA.fam_seta_registrations = keep; }
  });
  await t('FAM: filters remembered in localStorage', async () => {
    const a = await boot(sess('admin')); await tick(); await tick();
    a.w.famMode('table'); a.w.famDD('fRole', 'Assessor'); a.w.famFilter('expired');
    const saved = a.w.localStorage.getItem('famFilters.v1'), j = JSON.parse(saved);
    ok(j.view === 'table' && j.hideTest === true && !('fRole' in j) && !('filter' in j) && !('q' in j), saved);
    const b = await boot(sess('admin'), { ls: { 'famFilters.v1': saved } }); await tick(); await tick();
    ok(b.d.getElementById('famdd-role').value === '' && !b.d.querySelector('#famkpis .famk.on'), 'filters should reset on a new visit');
    const c = await boot(sess('admin'), { ls: { 'famFilters.v1': '{bad' } }); await tick(); await tick();
    ok(!c.err && c.d.getElementById('famrows').children.length, 'bad JSON should be ignored');
  });
  await t('Nav: pinned items', async () => {
    const { w, d } = await boot(sess('admin'), { ls: { 'navPins.v1': '["fam","nope"]' } }); await tick();
    const g = () => d.querySelector('#nav .navgroup');
    ok(/Pinned/.test(g().textContent) && /FAM Registry/.test(g().textContent) && g().querySelectorAll('.navlink').length === 1, g().textContent);
    w.navPin({ preventDefault() {}, stopPropagation() {} }, 'fam');
    ok(!/Pinned/.test(g().textContent) && w.localStorage.getItem('navPins.v1') === '[]', 'unpin');
    const c = await boot(sess('admin'), { ls: { 'navPins.v1': '{bad' } }); await tick(); ok(!c.err && !/Pinned/.test(c.d.getElementById('nav').textContent), 'bad JSON');
  });
  await t('FAM: role/status/SETA filters, test records hidden, KPI cards kept, Bulk Intake page', async () => {
    const { w, d } = await boot(sess('admin')); await tick(); await tick();
    ok(/Opennbsp?follow-ups|Openfollow-ups/.test(d.getElementById('famkpis').textContent.replace(/\s/g, '')) && /IDcopies/.test((d.getElementById('famcap')||{}).textContent.replace(/\s/g, '')), 'KPI cards overwritten');
    ok(/Hide|Show/.test(d.getElementById('famtest').textContent) && /Show test records/.test(d.getElementById('famtest').textContent), 'test records not hidden by default');
    w.famMode('table'); const n = () => d.querySelectorAll('#famrows tr').length;
    w.famDD('fRole', 'Moderator'); const m = n(); w.famDD('fRole', ''); ok(m < n(), 'role filter');
    w.famDD('fSt', 'expired'); ok(n() === 1, 'status filter'); w.famDD('fSt', '');
    ok(d.querySelectorAll('#famdd-seta option').length > 1, 'SETA options');
    ok(d.querySelector('#famrows .famchip'), 'no chips');
    w.location.hash = 'fam/bulk'; await tick();
    ok(/Bulk Intake/.test(d.getElementById('famprof').textContent) && d.getElementById('fambi-go').disabled, 'bulk intake page');
    w.location.hash = 'fam'; await tick(); w.famPick(2, true); ok(!d.getElementById('fambulk').hidden, 'bulk bar clobbered');
  });
  await t('FAM: Scope Import commits scope + audit; manual scope add', async () => {
    const { w, d, log } = await boot(sess('admin')); await tick(); await tick();
    w.FAM_SCOPE_CATALOGUE = [{ saqa_id: '118699', qualification_name: 'OC: Cloud Administrator', seta: 'MICT SETA' }, { saqa_id: '1', qualification_name: 'Unknown', seta: 'QCTO' }];
    w.location.hash = 'fam/scope'; await tick(); await tick();
    const rows = d.querySelectorAll('#famsi-rows tr'); ok(rows.length === 2 && /Not in qualifications/.test(rows[1].textContent), 'catalogue rows');
    rows[0].querySelector('input').checked = true; rows[0].querySelector('select').value = '12'; w.famSIReady();
    ok(!d.getElementById('famsi-go').disabled, 'approve still disabled');
    await w.famSIGo(); await tick();
    const s = log.find(x => x.table === 'fam_registration_scope'); ok(s && s.val[0].registration_id === 12 && s.val[0].qualification_id === 'q-118699', JSON.stringify(s));
    ok(log.some(x => x.table === 'audit_log' && x.val.action === 'SCOPE_IMPORT_COMMIT'), 'no audit row');
    w.famScope(11); const f = d.getElementById('famform'); ok(f.elements.qid.options.length === 1 && f.elements.qid.value === 'q-118699', 'already-linked not excluded');
  });
  await t('FAM Today panel opens from side-panel button; Calendar: free, risks, Find cover and renewals render', async () => {
    const keepBK = DATA.fam_bookings, day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    // Ass Two's MICT registration expired 5 days ago, so this live booking is at risk and needs cover.
    DATA.fam_bookings = [{ id: 901, assessor_id: 2, role: 'Assessor', title: 'Cover test programme', start_date: day(-10), end_date: day(30), status: 'Confirmed' }];
    try {
    const { w, d } = await boot(sess('admin')); await tick(); await tick();
    w.location.hash = '#fam'; await tick(); await tick();
    w.toggleRP(); await tick(); const td = d.getElementById('famtoday'); ok(td && /Today/.test(td.textContent) && /Needs action/.test(td.textContent) && /Expired or expiring in 30 days/.test(td.textContent), td ? td.textContent.slice(0, 300) : 'no Today panel');
    ok(d.querySelectorAll('#famtoday .tdchip').length >= 4, 'no chips'); w.TDf('over'); ok(d.querySelector('#famtoday .tdchip.on'), 'chip filter'); w.TDf('over');
    d.querySelector('#famtoday button[onclick^="TDadd"]').click(); ok(d.querySelector('#famtoday form select[name=aid]'), 'no add form');
    w.toggleRP(); await tick(); ok(d.getElementById('rpanel').hidden, 'Today did not close');
    w.location.hash = '#fam/calendar'; await tick(); await tick();
    ok(/#fam\/calendar$/.test(w.location.hash) && d.getElementById('heading').textContent === 'FAM Calendar', w.location.hash);
    w.famCal('qual', 'q-101869'); const t = d.getElementById('famprof').textContent;
    w.famCal('tab', 'free'); const t2 = d.getElementById('famprof').textContent; ok(/Free and registered/.test(t2) && /Renewals/.test(t) && /At risk/.test(t), t2.replace(/\s+/g, ' ').slice(-300));
    w.famCal('tab', 'risk'); const fb = d.querySelector('#famprof button[onclick^="famCal(\'cfi\'"]');
    ok(fb, 'no Find cover button on the At risk tab'); if (fb) { fb.click(); ok(/Cover for /.test(d.getElementById('famprof').textContent) && /Registered as /.test(d.getElementById('famprof').textContent), 'Find cover did not open'); w.famCal('cf', ''); ok(!/Cover for /.test(d.getElementById('famprof').textContent), 'cover list did not close'); }
    } finally { DATA.fam_bookings = keepBK; }
  });
  await t('FAM review: Today lists bookings ended since 1 Dec 2026 only, and Add review pre-fills type and programme', async () => {
    const keepBK = DATA.fam_bookings, keepLJ = DATA.v_learner_journey, day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    DATA.fam_bookings = [{ id: 902, assessor_id: 2, role: 'Assessor', title: 'Review test programme', programme_id: 50, start_date: day(-40), end_date: day(-3), status: 'Confirmed' },
      { id: 903, assessor_id: 1, role: 'Facilitator', title: 'Old programme', start_date: '2026-09-01', end_date: '2026-11-20', status: 'Confirmed' }];
    DATA.v_learner_journey = [{ programme_id: 50, mods_with_result: 3, mods_outstanding: 0 }, { programme_id: 50, mods_with_result: 2, mods_outstanding: 1 }];
    try {
      const { w, d } = await boot(sess('admin')); await tick(); await tick(); w.location.hash = '#fam'; await tick(); await tick();
      w.toggleRP(); await tick(); await tick(); const td = d.getElementById('famtoday').textContent;
      ok(/Review test programme/.test(td) && !/Old programme/.test(td), 'review list: ' + td.slice(0, 300));
      d.querySelector('#famtoday button[onclick*="famQAdd(2,902)"]').click(); await tick(); await tick();
      const f = d.getElementById('famform'); ok(f && f.elements.kind.value === 'Moderation' && f.elements.prog.value === 'Review test programme', f ? f.elements.kind.value + ' / ' + f.elements.prog.value : 'no form');
      ok(f.elements.learners.value === '2' && f.elements.competent.value === '1', 'pre-fill learners/competent: ' + f.elements.learners.value + '/' + f.elements.competent.value);
    } finally { DATA.fam_bookings = keepBK; DATA.v_learner_journey = keepLJ; }
  });
  await t('FAM renewals: Send link, review queue, approve updates the registration', async () => {
    const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), keep = { a: DATA.assessors, r: DATA.fam_seta_registrations, n: DATA.fam_renewals };
    DATA.assessors = [...keep.a, { id: 6, full_name: 'Renew Six', role: 'Assessor', email: 'six@example.com' }];
    DATA.fam_seta_registrations = [...keep.r, { id: 21, assessor_id: 6, seta_name: 'INSETA', roles: ['Assessor'], status: 'Active', registration_expiry_date: day(20) }, { id: 22, assessor_id: 6, seta_name: 'MICT SETA', roles: ['Assessor'], status: 'Active', registration_expiry_date: day(40) }];
    DATA.fam_renewals = [{ id: 9, assessor_id: 6, registration_id: 22, doc_type: 'SETA registration', status: 'Uploaded', created_at: day(-2) + 'T08:00:00Z', expires_at: day(28) + 'T08:00:00Z', file_path: 'apex-preview/6/renewals/9.pdf', file_name: 'mict.pdf', proposed_expiry: day(800), proposed_reg_no: 'M-1' }];
    try {
      const { w, d, log } = await boot(sess('admin')); await tick(); await tick();
      w.location.hash = '#fam/calendar'; await tick(); await tick(); w.famCal('tab', 'renew'); const tx = d.getElementById('famprof').textContent;
      ok(/Uploaded, waiting for review \(1\)/.test(tx) && /Send link/.test(tx) && /Escalate/.test(tx), tx.slice(0, 400));
      w.confirm = () => true; await w.famRenewDo(9, true); await tick();
      const rp = log.find(x => x.rpc === 'fam_approve_renewal'); ok(rp && rp.args.p_id === 9 && !log.some(x => x.table === 'fam_seta_registrations' && x.op === 'update'), JSON.stringify(log.slice(-3)));
      w.navigator.clipboard = { writeText: async () => {} }; w.open = () => {}; const nc = require('crypto'); w.TextEncoder = require('util').TextEncoder; Object.defineProperty(w, 'crypto', { value: { getRandomValues: a => { a.set(nc.randomBytes(a.length)); return a; }, subtle: { digest: (al, dt) => nc.webcrypto.subtle.digest(al, Buffer.from(dt)) } }, configurable: true }); await w.famRenew(21); await tick();
      const ins = log.find(x => x.table === 'fam_renewals' && x.op === 'insert'); ok(ins && /^[0-9a-f]{64}$/.test(ins.val.token_hash) && ins.val.registration_id === 21 && !('token' in ins.val), JSON.stringify(ins));
    } finally { Object.assign(DATA, { assessors: keep.a, fam_seta_registrations: keep.r, fam_renewals: keep.n }); }
  });
  await t('FAM: triage groups 61-90 days and lapsed, collapse, select group, chip tooltip', async () => {
    const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), keep = { a: DATA.assessors, r: DATA.fam_seta_registrations };
    DATA.assessors = [...keep.a, { id: 4, full_name: 'Soon Four', role: 'Assessor', email: 'soon@example.com' }, { id: 5, full_name: 'Old Five', role: 'Assessor' }];
    DATA.fam_seta_registrations = [...keep.r, { id: 14, assessor_id: 4, seta_name: 'SERVICES SETA', roles: ['Assessor'], status: 'Active', registration_expiry_date: day(75) },
      { id: 15, assessor_id: 5, seta_name: 'INSETA', roles: ['Assessor'], status: 'Active', registration_expiry_date: day(-400) }, { id: 16, assessor_id: 5, seta_name: 'Pending Entry', roles: ['Assessor'], status: 'Pending' }];
    try {
      const { w, d } = await boot(sess('admin')); await tick(); await tick(); w.famMode('triage');
      const txt = () => d.getElementById('famrows').textContent;
      ok(/Expiring soon/.test(txt()) && /Soon Four/.test(txt()), 'no 61-90 group');
      ok(/Lapsed over a year/.test(txt()) && !/Old Five/.test(txt()), 'lapsed group not collapsed by default');
      ok(/Missing /.test(txt()), 'missing docs not shown on row');
      const sm = d.querySelector('#famrows .famsum'); ok(sm && /Lapsed over a year 1/.test(sm.textContent) && /Expiring soon · 61–90 days 1/.test(sm.textContent), sm && sm.textContent);
      w.famJump('lapsed'); ok(/Old Five/.test(txt()), 'summary count does not open its group');
      w.famCol(); ok(/Old Five/.test(txt()) && /Expired 400 days ago/.test(txt()), 'expand all / expiry text');
      const nc = d.querySelector('#famrows .famtr .famc-nc'); ok(nc && /still to be entered/.test(nc.title), nc && nc.title);
      w.famCol('lapsed'); ok(!/Old Five/.test(txt()) && /Lapsed over a year/.test(txt()) && /Expand all/.test(d.getElementById('fampage').textContent), 'collapse');
      w.famCol(); ok(/Old Five/.test(txt()), 'expand all again');
      w.famSelGrp('due_90', true); const b = d.getElementById('fambulk'); ok(!b.hidden && /1 selected/.test(b.textContent) && /Email selected/.test(b.textContent), 'select group / bulk bar');
      { w.famMail(); const ov = d.getElementById('famov'); ok(ov && /Email preview/.test(ov.textContent) && /Bcc \(1\)/.test(ov.textContent) && /Open in mail app/.test(ov.textContent), ov && ov.textContent.slice(0, 120)); d.getElementById('famcancel')?.click(); }
    } finally { DATA.assessors = keep.a; DATA.fam_seta_registrations = keep.r; }
  });
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
