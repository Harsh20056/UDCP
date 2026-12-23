const { z } = require('zod');
const { ROLES, DEPARTMENT_VALUES } = require('../config/constants');

// Stored in lowercase so one address cannot be registered twice
const email = z.string().trim().toLowerCase().email();

const registerCitizenSchema = z.object({
  name: z.string().min(2).max(100),
  email,
  password: z.string().min(6),
  accountType: z.literal('citizen'),
});

const registerStaffSchema = z.object({
  name: z.string().min(2).max(100),
  email,
  password: z.string().min(6),
  accountType: z.literal('staff'),
  role: z.enum([ROLES.DEPARTMENT_PLANNER, ROLES.APPROVER, ROLES.FIELD_ENGINEER]),
  department: z.enum(DEPARTMENT_VALUES),
  phone: z.string().optional(),
});

const registerSchema = z.discriminatedUnion('accountType', [
  registerCitizenSchema,
  registerStaffSchema,
]);

const loginSchema = z.object({
  email,
  password: z.string().min(1),
});

const forgotPasswordSchema = z.object({
  email,
});

const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(6),
});

module.exports = {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
};
