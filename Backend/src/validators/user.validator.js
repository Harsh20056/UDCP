const { z } = require('zod');
const { STAFF_ROLES, DEPARTMENT_VALUES, ACCOUNT_STATUS } = require('../config/constants');
const { text, requiredText } = require('./common');

// The website sends no comment for either decision
const decideUserSchema = z.object({
  comment: text(1000).optional(),
});

const updateUserSchema = z.object({
  role: z.enum(STAFF_ROLES).optional(),
  department: z.enum(DEPARTMENT_VALUES).optional(),
  status: z.enum([ACCOUNT_STATUS.ACTIVE, ACCOUNT_STATUS.DISABLED]).optional(),
}).strict();

const profileSchema = z.object({
  name: requiredText(2, 100),
  phone: text(20).optional(),
  designation: text(100).optional(),
}).strict();

module.exports = { decideUserSchema, updateUserSchema, profileSchema };
