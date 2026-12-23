const { z } = require('zod');
const { ROLE_VALUES, ACCOUNT_STATUS_VALUES, DEPARTMENT_VALUES, RISK_LEVEL_VALUES, CONFLICT_STATUS_VALUES } = require('../config/constants');
const { text, optionalParam, paging } = require('./common');

const dateTime = z.string().max(40).refine(d => !Number.isNaN(Date.parse(d)), { message: 'must be a date' });

const listApprovalsSchema = z.object({
  status: optionalParam(z.enum(['PENDING', 'APPROVED', 'REJECTED'])),
});

const listConflictsSchema = z.object({
  riskLevel: optionalParam(z.enum(RISK_LEVEL_VALUES)),
  status: optionalParam(z.enum(CONFLICT_STATUS_VALUES)),
  department: optionalParam(z.enum(DEPARTMENT_VALUES)),
});

const listAuditLogsSchema = z.object({
  user: optionalParam(text(100)),
  action: optionalParam(text(50)),
  targetId: optionalParam(z.string().uuid()),
  dateFrom: optionalParam(dateTime),
  dateTo: optionalParam(dateTime),
  ...paging(25, 100),
});

const publicProjectsSchema = z.object({
  search: optionalParam(text(100)),
});

const listFeedbackSchema = z.object({
  status: optionalParam(z.enum(['NEW', 'REVIEWED'])),
  ...paging(20, 100),
});

const listUsersSchema = z.object({
  search: optionalParam(text(100)),
  role: optionalParam(z.enum(ROLE_VALUES)),
  status: optionalParam(z.enum(ACCOUNT_STATUS_VALUES)),
  ...paging(20, 100),
});

module.exports = { listFeedbackSchema, listUsersSchema, listApprovalsSchema, listConflictsSchema, listAuditLogsSchema, publicProjectsSchema };
