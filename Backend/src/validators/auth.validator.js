const { z } = require('zod');
const { ROLES, DEPARTMENT_VALUES } = require('../config/constants');
const { text, requiredText } = require('./common');
const commonPasswords = require('../utils/commonPasswords');

// Stored in lowercase so one address cannot be registered twice
const email = text(254).toLowerCase().email();

// bcrypt ignores everything after 72 bytes
const newPassword = z.string().min(8, 'must be at least 8 characters')
  .refine(p => Buffer.byteLength(p) <= 72, { message: 'must be at most 72 characters' })
  .refine(p => !commonPasswords.has(p.toLowerCase()), { message: 'is too common, please choose another' });

const registerCitizenSchema = z.object({
  name: requiredText(2, 100),
  email,
  password: newPassword,
  accountType: z.literal('citizen'),
});

const registerStaffSchema = z.object({
  name: requiredText(2, 100),
  email,
  password: newPassword,
  accountType: z.literal('staff'),
  role: z.enum([ROLES.DEPARTMENT_PLANNER, ROLES.APPROVER, ROLES.FIELD_ENGINEER]),
  department: z.enum(DEPARTMENT_VALUES),
  phone: text(20).optional(),
});

const registerSchema = z.discriminatedUnion('accountType', [
  registerCitizenSchema,
  registerStaffSchema,
]);

const loginSchema = z.object({
  email,
  password: z.string().min(1).max(200),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword,
});

module.exports = {
  changePasswordSchema,
  registerSchema,
  loginSchema,
};
