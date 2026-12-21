const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const validators = require('../utils/validators');
const generateToken = require('../utils/generateToken');
const User = require('../models/User');
const Lawyer = require('../models/Lawyer');
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');
const ContactMessage = require('../models/ContactMessage');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const BACKEND_DIR = path.join(__dirname, '..');
const SERVER_PATH = path.join(BACKEND_DIR, 'server.js');
const TEST_PORT = 5099;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const DISCONNECTED_PORT = 5098;
const DISCONNECTED_URL = `http://127.0.0.1:${DISCONNECTED_PORT}`;

function waitForServer(url, timeoutMs = 10000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = async () => {
      try {
        const res = await fetch(`${url}/api/health`);
        if (res.ok) return resolve();
      } catch {
        // retry
      }
      if (Date.now() - start > timeoutMs) {
        return reject(new Error(`Server at ${url} did not start within ${timeoutMs}ms`));
      }
      setTimeout(check, 200);
    };
    check();
  });
}

function getFutureDate(daysAhead = 5) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

function getPastDate(daysAgo = 3) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

async function reqJson(base, endpoint, options = {}) {
  const headers = { ...(options.headers || {}) };
  let body;
  if (options.rawBody !== undefined) {
    body = options.rawBody;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  const res = await fetch(`${base}${endpoint}`, {
    method: options.method || 'GET',
    headers,
    body,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, data };
}

// =====================================================================
// 1. UNIT TESTS (Validators & JWT helper)
// =====================================================================
test('Unit: validators handle valid and malicious inputs safely', () => {
  assert.equal(validators.isValidEmail('user@example.com'), true);
  assert.equal(validators.isValidEmail('not-an-email'), false);
  assert.equal(validators.isValidEmail({ $ne: null }), false);

  assert.equal(validators.isValidDateString('2027-01-15'), true);
  assert.equal(validators.isValidDateString('2027-02-31'), false);
  assert.equal(validators.isValidDateString('15-01-2027'), false);

  assert.equal(validators.isPastDate(getPastDate(2)), true);
  assert.equal(validators.isPastDate(getFutureDate(2)), false);

  assert.equal(validators.isValidPhone('+91 98765 43210'), true);
  assert.equal(validators.isValidPhone('123'), false);

  assert.equal(validators.cleanString({ $gt: '' }), '');
  assert.equal(validators.cleanString('  hello  '), 'hello');
  assert.equal(validators.escapeRegex('a.b*c+?(d)'), 'a\\.b\\*c\\+\\?\\(d\\)');

  const sanitized = validators.sanitizeUser({
    _id: 'abc',
    name: 'Test',
    email: 't@example.com',
    password: 'SECRET_HASH_SHOULD_NOT_LEAK',
    role: 'user',
  });
  assert.equal('password' in sanitized, false);
});

test('Unit: generateToken signs valid JWT and rejects placeholder secret', () => {
  const prev = process.env.JWT_SECRET;
  try {
    process.env.JWT_SECRET = 'replace_with_a_long_random_secret_string';
    assert.throws(() => generateToken('123'), /JWT_SECRET/);

    process.env.JWT_SECRET = 'unit-test-super-secret-value-12345';
    const token = generateToken('507f1f77bcf86cd799439011', 'user');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    assert.equal(decoded.id, '507f1f77bcf86cd799439011');
    assert.equal(decoded.role, 'user');
  } finally {
    process.env.JWT_SECRET = prev;
  }
});

// =====================================================================
// 2. SERVER, SECURITY, CORS & DB-UNAVAILABLE TESTS (always runnable)
// =====================================================================
test('Server & Security: health, headers, 404, bad JSON, CORS, DB-unavailable 503', async (t) => {
  const child = spawn(process.execPath, [SERVER_PATH], {
    cwd: BACKEND_DIR,
    env: {
      ...process.env,
      PORT: String(DISCONNECTED_PORT),
      MONGODB_URI: 'mongodb://127.0.0.1:27099/unreachable-test-db',
    },
    stdio: 'pipe',
  });

  t.after(() => {
    child.kill('SIGTERM');
  });

  await waitForServer(DISCONNECTED_URL);

  // Health reports degraded cleanly when configured DB cannot connect
  const health = await reqJson(DISCONNECTED_URL, '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.service, 'law-linker-backend');
  assert.equal(health.data.status, 'degraded');
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(health.headers.get('x-frame-options'), 'DENY');
  assert.equal(health.headers.get('x-powered-by'), null);

  // 404 handler
  const notFoundRes = await reqJson(DISCONNECTED_URL, '/api/non-existent-route');
  assert.equal(notFoundRes.status, 404);
  assert.equal(notFoundRes.data.status, 'error');

  // Malformed JSON returns 400 (not 500)
  const badJson = await reqJson(DISCONNECTED_URL, '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    rawBody: '{bad-json',
  });
  assert.equal(badJson.status, 400);

  // CORS allows localhost:5500
  const goodCors = await reqJson(DISCONNECTED_URL, '/api/health', {
    headers: { Origin: 'http://localhost:5500' },
  });
  assert.equal(goodCors.status, 200);
  assert.equal(goodCors.headers.get('access-control-allow-origin'), 'http://localhost:5500');

  // CORS blocks unknown origin with 403
  const badCors = await reqJson(DISCONNECTED_URL, '/api/health', {
    headers: { Origin: 'https://evil-attacker.example' },
  });
  assert.equal(badCors.status, 403);

  // DB-unavailable routes fail fast (<1s) with 503 instead of hanging 10s
  const t0 = Date.now();
  const dbDown = await reqJson(DISCONNECTED_URL, '/api/criminals/search?name=Sample');
  const elapsed = Date.now() - t0;
  assert.equal(dbDown.status, 503);
  assert.equal(dbDown.data.status, 'error');
  assert.ok(elapsed < 2000, `Expected fast 503, got ${elapsed}ms`);

  // No secrets leaked in health or error payloads
  const combined = JSON.stringify({ health: health.data, dbDown: dbDown.data });
  assert.equal(combined.includes('mongodb+srv://'), false);
  assert.equal(combined.includes(process.env.JWT_SECRET || '__NO_SECRET__'), false);
});

// =====================================================================
// 3. FULL MONGODB ATLAS INTEGRATION TESTS (runs when Atlas is reachable)
// =====================================================================
test('Full API Integration (MongoDB Atlas)', async (t) => {
  let dbReachable = false;
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    dbReachable = mongoose.connection.readyState === 1;
  } catch (err) {
    t.skip(`MongoDB Atlas unreachable from current IP/network: ${err.message}`);
    return;
  }

  if (!dbReachable) {
    t.skip('MongoDB Atlas not connected.');
    return;
  }

  const runId = Date.now();
  const email1 = `qa-user1-${runId}@example.com`;
  const email2 = `qa-user2-${runId}@example.com`;
  const createdIds = { users: [], lawyers: [], appointments: [], payments: [], contacts: [] };

  const child = spawn(process.execPath, [SERVER_PATH], {
    cwd: BACKEND_DIR,
    env: { ...process.env, PORT: String(TEST_PORT) },
    stdio: 'pipe',
  });

  t.after(async () => {
    child.kill('SIGTERM');
    // Cleanup ONLY synthetic records created by this test run
    if (createdIds.payments.length) await Payment.deleteMany({ _id: { $in: createdIds.payments } });
    if (createdIds.appointments.length) await Appointment.deleteMany({ _id: { $in: createdIds.appointments } });
    if (createdIds.lawyers.length) await Lawyer.deleteMany({ _id: { $in: createdIds.lawyers } });
    if (createdIds.contacts.length) await ContactMessage.deleteMany({ _id: { $in: createdIds.contacts } });
    if (createdIds.users.length) await User.deleteMany({ _id: { $in: createdIds.users } });
    await mongoose.disconnect();
  });

  await waitForServer(BASE_URL);
  // Give server a moment to establish Atlas connection
  let connected = false;
  for (let i = 0; i < 20; i++) {
    const h = await reqJson(BASE_URL, '/api/health');
    if (h.data.database?.status === 'connected') {
      connected = true;
      break;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  assert.equal(connected, true, 'Test server should connect to MongoDB Atlas');

  // --- Auth: missing body never causes 500 ---
  const emptyLogin = await reqJson(BASE_URL, '/api/auth/login', { method: 'POST' });
  assert.equal(emptyLogin.status, 400);

  // --- Auth: validation ---
  assert.equal((await reqJson(BASE_URL, '/api/auth/register', { method: 'POST', body: { name: 'A', email: 'bad', password: '123' } })).status, 400);
  assert.equal((await reqJson(BASE_URL, '/api/auth/register', { method: 'POST', body: { name: 'QA User', email: 'invalid-email', password: 'password123' } })).status, 400);
  assert.equal((await reqJson(BASE_URL, '/api/auth/register', { method: 'POST', body: { name: 'QA User', email: email1, password: '123' } })).status, 400);

  // --- Auth: register user 1 ---
  const reg1 = await reqJson(BASE_URL, '/api/auth/register', {
    method: 'POST',
    body: { name: 'QA User One', email: email1, phone: '+91 98765 00001', password: 'StrongPassword1!' },
  });
  assert.equal(reg1.status, 201);
  assert.ok(reg1.data.token);
  assert.equal('password' in reg1.data.user, false);
  const token1 = reg1.data.token;
  createdIds.users.push(reg1.data.user.id);

  // Password actually hashed in MongoDB
  const dbUser1 = await User.findById(reg1.data.user.id).select('+password');
  assert.notEqual(dbUser1.password, 'StrongPassword1!');
  assert.equal(await bcrypt.compare('StrongPassword1!', dbUser1.password), true);

  // --- Auth: duplicate email prevented ---
  const dup = await reqJson(BASE_URL, '/api/auth/register', {
    method: 'POST',
    body: { name: 'Dup User', email: email1, password: 'StrongPassword1!' },
  });
  assert.equal(dup.status, 409);

  // --- Auth: login edge cases & NoSQL injection blocked ---
  assert.equal((await reqJson(BASE_URL, '/api/auth/login', { method: 'POST', body: { email: email1, password: 'wrong' } })).status, 401);
  assert.equal((await reqJson(BASE_URL, '/api/auth/login', { method: 'POST', body: { email: `missing-${runId}@example.com`, password: 'StrongPassword1!' } })).status, 401);
  assert.equal((await reqJson(BASE_URL, '/api/auth/login', { method: 'POST', body: { email: { $ne: null }, password: 'x' } })).status, 400);

  const login1 = await reqJson(BASE_URL, '/api/auth/login', {
    method: 'POST',
    body: { email: email1, password: 'StrongPassword1!' },
  });
  assert.equal(login1.status, 200);
  assert.equal('password' in login1.data.user, false);

  // --- Auth: protected route checks (missing, invalid, expired JWT) ---
  assert.equal((await reqJson(BASE_URL, '/api/auth/me')).status, 401);
  assert.equal((await reqJson(BASE_URL, '/api/auth/me', { headers: { Authorization: 'Bearer not.a.token' } })).status, 401);
  const expiredToken = jwt.sign({ id: reg1.data.user.id }, process.env.JWT_SECRET, { expiresIn: '-1s' });
  assert.equal((await reqJson(BASE_URL, '/api/auth/me', { headers: { Authorization: `Bearer ${expiredToken}` } })).status, 401);
  assert.equal((await reqJson(BASE_URL, '/api/auth/me', { headers: { Authorization: `Bearer ${token1}` } })).status, 200);

  // Register user 2 for unauthorized ownership tests
  const reg2 = await reqJson(BASE_URL, '/api/auth/register', {
    method: 'POST',
    body: { name: 'QA User Two', email: email2, password: 'StrongPassword2!' },
  });
  assert.equal(reg2.status, 201);
  const token2 = reg2.data.token;
  createdIds.users.push(reg2.data.user.id);

  // --- Profile: update permitted fields, cannot escalate role ---
  const profUpdate = await reqJson(BASE_URL, '/api/users/profile', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token1}` },
    body: { name: 'QA User Updated', city: 'Patna', bio: 'QA test bio', role: 'admin' },
  });
  assert.equal(profUpdate.status, 200);
  assert.equal(profUpdate.data.user.name, 'QA User Updated');
  assert.equal(profUpdate.data.user.role, 'user');

  // --- Lawyers module ---
  const listAll = await reqJson(BASE_URL, '/api/lawyers');
  assert.equal(listAll.status, 200);
  assert.ok(listAll.data.lawyers.length > 0);
  const firstLawyer = listAll.data.lawyers[0];

  assert.equal((await reqJson(BASE_URL, '/api/lawyers/filters')).status, 200);
  assert.equal((await reqJson(BASE_URL, `/api/lawyers/${firstLawyer._id}`)).status, 200);
  assert.equal((await reqJson(BASE_URL, '/api/lawyers/not-valid-id')).status, 400);
  assert.equal((await reqJson(BASE_URL, '/api/lawyers/507f1f77bcf86cd799439011')).status, 404);
  assert.equal((await reqJson(BASE_URL, '/api/lawyers?search=ZZZ_NO_MATCH_999')).data.count, 0);
  assert.equal((await reqJson(BASE_URL, `/api/lawyers?specialization=${encodeURIComponent(firstLawyer.specialization)}`)).status, 200);
  assert.equal((await reqJson(BASE_URL, `/api/lawyers?location=${encodeURIComponent(firstLawyer.location)}`)).status, 200);

  // Empty numeric strings rejected
  assert.equal((await reqJson(BASE_URL, '/api/lawyers', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: { name: 'Bad Num Lawyer', specialization: 'Civil Law', qualification: 'LLB', location: 'Delhi', phone: '+91 90000 00000', experienceYears: '', consultationFee: '' },
  })).status, 400);

  // Unauthenticated lawyer creation blocked
  assert.equal((await reqJson(BASE_URL, '/api/lawyers', { method: 'POST', body: {} })).status, 401);

  // Create QA lawyer
  const newLawyer = await reqJson(BASE_URL, '/api/lawyers', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: {
      name: `QA Demo Advocate ${runId}`,
      specialization: 'Civil Law',
      qualification: 'LLB (QA Test)',
      location: 'QA City',
      phone: '+91 90000 99999',
      experienceYears: 5,
      consultationFee: 1500,
    },
  });
  assert.equal(newLawyer.status, 201);
  createdIds.lawyers.push(newLawyer.data.lawyer._id);

  // --- Appointments ---
  const futureDate = getFutureDate(10);
  const slot = newLawyer.data.lawyer.availableSlots[0];
  assert.equal((await reqJson(BASE_URL, '/api/appointments', { method: 'POST', headers: { Authorization: `Bearer ${token1}` }, body: {} })).status, 400);
  assert.equal((await reqJson(BASE_URL, '/api/appointments', { method: 'POST', headers: { Authorization: `Bearer ${token1}` }, body: { lawyerId: newLawyer.data.lawyer._id, date: '2020-01-01', timeSlot: slot } })).status, 400);
  assert.equal((await reqJson(BASE_URL, '/api/appointments', { method: 'POST', headers: { Authorization: `Bearer ${token1}` }, body: { lawyerId: newLawyer.data.lawyer._id, date: 'bad-date', timeSlot: slot } })).status, 400);

  const appt1 = await reqJson(BASE_URL, '/api/appointments', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: { lawyerId: newLawyer.data.lawyer._id, date: futureDate, timeSlot: slot, caseType: 'QA Consultation' },
  });
  assert.equal(appt1.status, 201);
  const apptId = appt1.data.appointment._id;
  createdIds.appointments.push(apptId);

  // Duplicate booking blocked
  const dupAppt = await reqJson(BASE_URL, '/api/appointments', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` },
    body: { lawyerId: newLawyer.data.lawyer._id, date: futureDate, timeSlot: slot },
  });
  assert.equal(dupAppt.status, 409);

  // Slots endpoint reflects booked slot
  const slotsRes = await reqJson(BASE_URL, `/api/lawyers/${newLawyer.data.lawyer._id}/slots?date=${futureDate}`);
  assert.equal(slotsRes.data.bookedSlots.includes(slot), true);

  // Unauthorized access by user 2 blocked
  assert.equal((await reqJson(BASE_URL, `/api/appointments/${apptId}`, { headers: { Authorization: `Bearer ${token2}` } })).status, 403);

  // --- Demo Payments ---
  assert.equal((await reqJson(BASE_URL, '/api/payments/demo', { method: 'POST', headers: { Authorization: `Bearer ${token1}` }, body: { appointmentId: apptId, method: 'demo_upi', cardNumber: '4111111111111111' } })).status, 400);
  assert.equal((await reqJson(BASE_URL, '/api/payments/demo', { method: 'POST', headers: { Authorization: `Bearer ${token1}` }, body: { appointmentId: apptId, method: 'real_card' } })).status, 400);
  assert.equal((await reqJson(BASE_URL, '/api/payments/demo', { method: 'POST', headers: { Authorization: `Bearer ${token2}` }, body: { appointmentId: apptId, method: 'demo_upi' } })).status, 403);

  const pay1 = await reqJson(BASE_URL, '/api/payments/demo', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: { appointmentId: apptId, method: 'demo_upi' },
  });
  assert.equal(pay1.status, 201);
  assert.equal(pay1.data.payment.isDemo, true);
  assert.equal(pay1.data.appointment.paymentStatus, 'demo_paid');
  createdIds.payments.push(pay1.data.payment._id);

  // Duplicate payment is idempotent (200)
  const payDup = await reqJson(BASE_URL, '/api/payments/demo', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: { appointmentId: apptId, method: 'demo_upi' },
  });
  assert.equal(payDup.status, 200);
  assert.equal(payDup.data.alreadyPaid, true);

  // Cancel marks BOTH appointment AND payment record as demo_refunded
  const cancelRes = await reqJson(BASE_URL, `/api/appointments/${apptId}/cancel`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.data.appointment.paymentStatus, 'demo_refunded');
  const payAfterCancel = await reqJson(BASE_URL, `/api/payments/appointment/${apptId}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(payAfterCancel.data.payment.status, 'demo_refunded');

  // --- Know Criminal Demo ---
  assert.equal((await reqJson(BASE_URL, '/api/criminals/search')).status, 400);
  assert.equal((await reqJson(BASE_URL, '/api/criminals/search?name=a')).status, 400);
  const crimHit = await reqJson(BASE_URL, '/api/criminals/search?name=Sample');
  assert.equal(crimHit.status, 200);
  assert.equal(crimHit.data.isFictionalDemo, true);
  assert.ok(crimHit.data.count > 0);
  assert.equal((await reqJson(BASE_URL, '/api/criminals/search?name=ZZZ_NOBODY_999')).data.count, 0);
  assert.equal((await reqJson(BASE_URL, '/api/criminals/search?name=.*+?()')).status, 200);

  // --- Contact Form ---
  assert.equal((await reqJson(BASE_URL, '/api/contact', { method: 'POST', body: { name: '', email: 'a@b.com', subject: 'Hi', message: 'Hello world test' } })).status, 400);
  assert.equal((await reqJson(BASE_URL, '/api/contact', { method: 'POST', body: { name: 'QA', email: 'bad', subject: 'Hi!', message: 'Hello world test' } })).status, 400);
  assert.equal((await reqJson(BASE_URL, '/api/contact', { method: 'POST', body: { name: 'QA', email: email1, subject: 'Hi!', message: 'short' } })).status, 400);
  const contactOk = await reqJson(BASE_URL, '/api/contact', {
    method: 'POST',
    body: { name: 'QA Tester', email: email1, subject: `QA Contact ${runId}`, message: 'Automated end-to-end contact test message.' },
  });
  assert.equal(contactOk.status, 201);
  assert.ok(contactOk.data.ticketId);
  createdIds.contacts.push(contactOk.data.ticketId);
});
