// The main journeys through the real server, on a temporary database
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, visitor } = require('./helpers');

let server;
const people = {};

const newProject = (extra) => ({
  name: 'Test footpath repair',
  department: 'PWD',
  description: 'Repairing the footpath for the automatic tests.',
  budget: 100000,
  startDate: '2031-01-01',
  endDate: '2031-02-01',
  priority: 'LOW',
  location: { lat: 23.9, lng: 77.9, address: 'Test Lane', roadName: 'Test Lane' },
  status: 'SUBMITTED',
  ...extra,
});

const expect = (res, status) => {
  assert.equal(res.status, status, JSON.stringify(res.body));
  return res.body;
};

const decide = async (person, projectId, decision, comment) => {
  const { data } = expect(await person.get('/approvals'), 200);
  const { projectUpdatedAt } = data.find(a => a.projectId === projectId);
  return person.post(`/approvals/${projectId}/${decision}`, { projectUpdatedAt, comment });
};

before(async () => {
  server = await startServer();
  const logins = {
    admin: ['admin@udcp.gov', 'Admin@123'],
    approver: ['approver@udcp.gov', 'Staff@123'],
    planner: ['planner.pwd@udcp.gov', 'Staff@123'],
    otherPlanner: ['planner.telecom@udcp.gov', 'Staff@123'],
    engineer: ['engineer@udcp.gov', 'Staff@123'],
  };
  await Promise.all(Object.entries(logins).map(async ([who, [email, password]]) => {
    people[who] = visitor(server.base);
    expect(await people[who].login(email, password), 200);
  }));
  people.guest = visitor(server.base);
});

after(() => server?.stop());

test('a project goes from rejected to completed', async () => {
  const { planner, approver, otherPlanner, engineer } = people;
  const { id } = expect(await planner.post('/projects', newProject()), 201);

  // Work can't start before approval
  expect(await planner.post(`/projects/${id}/status`, { status: 'SCHEDULED' }), 409);
  expect(await decide(approver, id, 'reject', 'Please add more detail'), 200);
  expect(await otherPlanner.post(`/projects/${id}/submit`), 404);
  assert.equal(expect(await planner.post(`/projects/${id}/submit`), 200).status, 'SUBMITTED');
  expect(await planner.post(`/projects/${id}/submit`), 409);

  // The new request is waiting again, without the old decision
  const again = (await approver.get('/approvals')).body.data.filter(a => a.projectId === id);
  assert.equal(again.length, 1);
  assert.equal(again[0].status, 'PENDING');
  assert.equal(again[0].comment, null);

  expect(await decide(approver, id, 'approve'), 200);
  expect(await approver.post(`/projects/${id}/status`, { status: 'SCHEDULED' }), 403);
  expect(await engineer.post(`/projects/${id}/status`, { status: 'SCHEDULED' }), 404); // Water department
  expect(await planner.post(`/projects/${id}/status`, { status: 'COMPLETED' }), 409);
  expect(await planner.post(`/projects/${id}/status`, { status: 'REJECTED' }), 400);
  expect(await planner.post(`/projects/${id}/status`, { status: 'SCHEDULED' }), 200);
  expect(await planner.post(`/projects/${id}/progress`, { progressPercent: 10 }), 409);
  expect(await planner.post(`/projects/${id}/status`, { status: 'IN_PROGRESS' }), 200);

  const half = expect(await planner.post(`/projects/${id}/progress`, { progressPercent: 50, budgetUtilized: 40000 }), 200);
  assert.deepEqual([half.progressPercent, half.budgetUtilized], [50, 40000]);
  for (const bad of [{ progressPercent: 101 }, { progressPercent: 1.5 }, { budgetUtilized: -1 }]) {
    expect(await planner.post(`/projects/${id}/progress`, bad), 400);
  }

  const done = expect(await planner.post(`/projects/${id}/status`, { status: 'COMPLETED' }), 200);
  assert.deepEqual([done.status, done.progressPercent], ['COMPLETED', 100]);
  expect(await planner.post(`/projects/${id}/progress`, { progressPercent: 20 }), 409);
  assert.equal(expect(await planner.post(`/projects/${id}/progress`, { budgetUtilized: 95000 }), 200).budgetUtilized, 95000);
});

test('field engineers can move their own department\'s work on', async () => {
  const { admin, engineer } = people;
  const { id } = expect(await admin.post('/projects', newProject({ department: 'Water Supply & Sewerage' })), 201);
  expect(await decide(admin, id, 'approve'), 200);
  assert.equal(expect(await engineer.post(`/projects/${id}/status`, { status: 'SCHEDULED' }), 200).status, 'SCHEDULED');
});

test('an escalated project can only be decided by the admin', async () => {
  const { admin, approver, planner } = people;
  const { id } = expect(await planner.post('/projects', newProject()), 201);
  expect(await approver.post(`/approvals/${id}/escalate`, { comment: 'short' }), 400);
  expect(await planner.post(`/approvals/${id}/escalate`, { comment: 'Too big for one office' }), 403);
  expect(await approver.post(`/approvals/${id}/escalate`, { comment: 'Too big for one office' }), 200);
  expect(await approver.post(`/approvals/${id}/escalate`, { comment: 'Too big for one office' }), 409);
  expect(await decide(approver, id, 'approve'), 403);
  expect(await decide(admin, id, 'approve'), 200);
});

test('acknowledging a conflict is saved', async () => {
  const { planner, otherPlanner, engineer } = people;
  const { data } = (await people.admin.get('/conflicts?status=OPEN')).body;
  const conflict = data.find(c => c.departmentsInvolved.includes('PWD') && !c.departmentsInvolved.includes('Telecom'));
  expect(await engineer.post(`/conflicts/${conflict.id}/acknowledge`), 403);
  expect(await otherPlanner.post(`/conflicts/${conflict.id}/acknowledge`), 404);
  expect(await planner.post(`/conflicts/${conflict.id}/acknowledge`), 200);
  expect(await planner.post(`/conflicts/${conflict.id}/acknowledge`), 409);
  assert.equal((await planner.get(`/conflicts/${conflict.id}`)).body.status, 'ACKNOWLEDGED');
});

test('citizen feedback reaches the right staff', async () => {
  const { guest, admin, planner, otherPlanner, engineer } = people;
  const { data: projects } = (await guest.get('/citizen/projects')).body;
  const project = projects.find(p => p.department === 'PWD');
  const hidden = expect(await planner.post('/projects', newProject()), 201);

  expect(await guest.post('/citizen/feedback', { projectId: project.id, category: 'COMPLAINT', message: 'Too much dust' }), 201);
  expect(await guest.post('/citizen/feedback', { projectId: '', category: 'PRAISE', message: 'Nice website' }), 201);
  expect(await guest.post('/citizen/feedback', { projectId: hidden.id, message: 'Not public yet' }), 400);
  expect(await guest.post('/citizen/feedback', { category: 'OTHER', message: 'Unknown type' }), 400);

  expect(await guest.get('/feedback'), 401);
  expect(await engineer.get('/feedback'), 403);
  assert.equal(expect(await admin.get('/feedback'), 200).total, 2);
  assert.equal(expect(await otherPlanner.get('/feedback'), 200).total, 0);
  const mine = expect(await planner.get('/feedback?status=NEW'), 200);
  assert.deepEqual(mine.data.map(f => f.message), ['Too much dust']);

  expect(await otherPlanner.post(`/feedback/${mine.data[0].id}/review`), 404);
  expect(await planner.post(`/feedback/${mine.data[0].id}/review`), 200);
  expect(await admin.post(`/feedback/${mine.data[0].id}/review`), 409);
  assert.equal((await planner.get('/feedback?status=NEW')).body.total, 0);
});

test('profile and notification settings are saved', async () => {
  const { planner } = people;
  expect(await planner.call('PUT', '/users/me', { name: 'New Name', phone: '12345', designation: 'Lead' }), 200);
  expect(await planner.call('PUT', '/users/me', { name: 'New Name', role: 'admin' }), 400);
  const again = visitor(server.base);
  const { user } = expect(await again.login('planner.pwd@udcp.gov', 'Staff@123'), 200);
  assert.deepEqual([user.name, user.phone, user.designation, user.role], ['New Name', '12345', 'Lead', 'department_planner']);
  assert.ok(!('password_hash' in user) && !('token_version' in user));

  const count = async () => (await planner.get('/notifications')).body.data.filter(n => n.type === 'CONFLICT_DETECTED').length;
  assert.ok(await count() > 0);
  expect(await planner.call('PUT', '/notifications/preferences', { conflictAlerts: false }), 200);
  assert.equal((await planner.get('/notifications/preferences')).body.conflictAlerts, false);
  assert.equal(await count(), 0);
});

test('staff can be managed, and passwords changed', async () => {
  const { admin, planner } = people;
  const staff = visitor(server.base);
  const { user } = expect(await staff.post('/auth/register', {
    accountType: 'staff', name: 'Test Officer', email: 'officer@example.com', password: 'river-kite-82', role: 'field_engineer', department: 'PWD',
  }), 201);
  const change = (id, body, who = admin) => who.call('PATCH', `/users/${id}`, body);

  expect(await change(user.id, { role: 'approver' }), 409); // still waiting for approval
  expect(await admin.post(`/users/${user.id}/approve`), 200);
  expect(await staff.login('officer@example.com', 'river-kite-82'), 200);

  // Password: other logins end, this one goes on
  const otherDevice = visitor(server.base);
  await otherDevice.login('officer@example.com', 'river-kite-82');
  expect(await staff.post('/auth/password', { currentPassword: 'wrong', newPassword: 'cloud-table-19' }), 400);
  expect(await staff.post('/auth/password', { currentPassword: 'river-kite-82', newPassword: 'password123' }), 400);
  expect(await staff.post('/auth/password', { currentPassword: 'river-kite-82', newPassword: 'cloud-table-19' }), 200);
  expect(await staff.get('/projects'), 200);
  expect(await otherDevice.get('/projects'), 401);
  expect(await otherDevice.login('officer@example.com', 'river-kite-82'), 401);

  // Role, then stopping and starting the account
  expect(await planner.get('/users'), 403);
  expect(await change(user.id, { status: 'DISABLED' }, planner), 403);
  expect(await change(user.id, { role: 'admin' }), 400);
  assert.equal(expect(await change(user.id, { role: 'department_planner', department: 'Telecom' }), 200).department, 'Telecom');
  expect(await staff.get('/projects'), 401);
  expect(await staff.login('officer@example.com', 'cloud-table-19'), 200);
  expect(await change(user.id, { status: 'DISABLED' }), 200);
  expect(await staff.get('/projects'), 401);
  expect(await staff.login('officer@example.com', 'cloud-table-19'), 403);
  expect(await change(user.id, { status: 'ACTIVE' }), 200);
  expect(await staff.login('officer@example.com', 'cloud-table-19'), 200);

  // Shared demo accounts and admins are protected
  const { data } = expect(await admin.get('/users?search=udcp.gov&limit=100'), 200);
  const find = (email) => data.find(u => u.email === email).id;
  expect(await change(find('approver@udcp.gov'), { status: 'DISABLED' }), 403);
  expect(await change(find('admin@udcp.gov'), { status: 'DISABLED' }), 403);
  expect(await planner.post('/auth/password', { currentPassword: 'Staff@123', newPassword: 'cloud-table-19' }), 403);
});

test('only requests from the website are answered', async () => {
  const direct = (address, headers) => fetch(`${server.base}${address}`, { headers }).then(r => r.status);
  assert.equal(await direct('/health'), 200);
  for (const address of ['/api/citizen/stats', '/api/socket.io/?EIO=4&transport=polling']) {
    assert.equal(await direct(address), 403);
    assert.equal(await direct(address, { 'x-proxy-key': 'wrong' }), 403);
  }
  expect(await people.guest.get('/citizen/stats'), 200);
});

test('contact details of visitors are partly hidden', async () => {
  const { admin } = people;
  const guest = visitor(server.base);
  const secrets = ['private.person', '73129084', '127.0.0.1'];
  const contact = { name: 'Private Visitor', email: 'private.person@example.com', phone: '7312908455' };

  expect(await guest.post('/auth/register', { ...contact, accountType: 'staff', password: 'river-kite-82', role: 'approver', department: 'PWD' }), 201);
  expect(await guest.login(contact.email, 'wrong'), 401);
  expect(await guest.post('/citizen/feedback', { ...contact, message: 'Please call me' }), 201);

  const pages = await Promise.all(['/users?limit=100', '/users/pending-staff', '/feedback', '/audit-logs'].map(a => admin.get(a)));
  const seen = pages.map(page => JSON.stringify(expect(page, 200)));
  seen.push(JSON.stringify(expect(await admin.post(`/users/${pages[1].body.find(u => u.name === contact.name).id}/approve`), 200)));
  for (const text of seen) {
    assert.ok(text.includes('p***@example.com'));
    for (const secret of secrets) assert.ok(!text.includes(secret), secret);
  }
  // Searching must not confirm a hidden email either
  for (const address of ['/users?search=private.p', '/audit-logs?user=private.p']) assert.equal((await admin.get(address)).body.total, 0);
  assert.equal(expect(await guest.login(contact.email, 'river-kite-82'), 200).user.email, contact.email);
});
