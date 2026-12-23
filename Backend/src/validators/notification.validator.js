const { z } = require('zod');

const setting = z.boolean().optional();

const preferencesSchema = z.object({
  email: setting,
  sms: setting,
  inApp: setting,
  conflictAlerts: setting,
  approvalUpdates: setting,
  projectUpdates: setting,
});

module.exports = { preferencesSchema };
