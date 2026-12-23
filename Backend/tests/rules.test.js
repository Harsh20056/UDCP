// Rules that need no server or database
const test = require('node:test');
const assert = require('node:assert/strict');
const { PERMISSIONS, can } = require('../src/utils/permissions');
const { ROLE_VALUES, PROJECT_STATUS_VALUES, STATUS_TRANSITIONS } = require('../src/config/constants');
const { canSeeNotification } = require('../src/utils/access');
const { isSameRoad, scoreToRisk } = require('../src/services/conflictDetection.service');
const { registerSchema } = require('../src/validators/auth.validator');

test('the website and the server use the same permissions', async () => {
  const site = await import('../../Frontend/src/utils/permissions.js');
  const siteConstants = await import('../../Frontend/src/config/constants.js');
  assert.deepEqual(site.PERMISSIONS, PERMISSIONS);
  assert.deepEqual(siteConstants.STATUS_TRANSITIONS, STATUS_TRANSITIONS);

  for (const role of ROLE_VALUES) {
    for (const action of Object.keys(PERMISSIONS)) {
      for (const department of ['PWD', 'Telecom']) {
        for (const status of PROJECT_STATUS_VALUES) {
          const user = { role, department: 'PWD' };
          const context = { project: { department, status } };
          assert.equal(site.can(user, action, context), can(user, action, context), `${role} ${action} ${department} ${status}`);
        }
      }
    }
  }
});

test('road names match on whole words only', () => {
  assert.ok(isSameRoad('Kolar Road, Bhopal', 'kolar road'));
  assert.ok(!isSameRoad('Kolar Road', 'Link Road'));
  assert.ok(!isSameRoad('MG', 'MG'));
});

test('scores turn into risk levels', () => {
  assert.deepEqual([29, 30, 60, 85].map(scoreToRisk), ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
});

test('notifications follow role, department and settings', () => {
  const planner = { id: '1', role: 'department_planner', department: 'PWD' };
  const notice = { type: 'PROJECT_UPDATED', recipient_roles: ['department_planner'], recipient_departments: ['PWD'] };
  assert.ok(canSeeNotification(planner, notice));
  assert.ok(!canSeeNotification({ ...planner, department: 'Telecom' }, notice));
  assert.ok(!canSeeNotification({ ...planner, role: 'field_engineer' }, notice));
  assert.ok(!canSeeNotification({ ...planner, notification_preferences: { projectUpdates: false } }, notice));
});

test('weak passwords are refused', () => {
  const account = { name: 'Asha', email: 'asha@example.com', accountType: 'citizen' };
  assert.ok(!registerSchema.safeParse({ ...account, password: 'short' }).success);
  assert.ok(!registerSchema.safeParse({ ...account, password: 'password123' }).success);
  assert.ok(registerSchema.safeParse({ ...account, password: 'river-kite-82' }).success);
});
