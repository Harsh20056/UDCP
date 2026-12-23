const { z } = require('zod');
const { DEPARTMENT_VALUES, PRIORITY_VALUES, PROJECT_STATUS, PROJECT_STATUS_VALUES } = require('../config/constants');
const { text, requiredText, optionalParam, paging } = require('./common');

const date = z.string().date('must be a real date, like 2026-12-31')
  .refine(d => d >= '2000-01-01' && d <= '2100-12-31', { message: 'must be between 2000 and 2100' });

const fields = {
  name: requiredText(3, 200),
  department: z.enum(DEPARTMENT_VALUES),
  description: requiredText(10, 5000),
  budget: z.number().positive('must be greater than 0').max(1e12, 'is too large'),
  startDate: date,
  endDate: date,
  priority: z.enum(PRIORITY_VALUES),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    address: text(200).optional(),
    roadName: text(200).optional(),
  }),
  assignedOfficer: text(100).optional(),
};

const endsAfterStart = [
  p => !p.startDate || !p.endDate || p.endDate >= p.startDate,
  { message: 'cannot be earlier than the start date', path: ['endDate'] },
];

const createProjectSchema = z.object({
  ...fields,
  // Later stages are only reached through the approval workflow
  status: z.enum([PROJECT_STATUS.DRAFT, PROJECT_STATUS.SUBMITTED]).optional(),
}).refine(...endsAfterStart);

// Strict, so trying to set the stage, spending or progress here is refused
const updateProjectSchema = z.object(fields).partial().strict().refine(...endsAfterStart);

// The stages after approval. The ones before it have their own endpoints.
const projectStatusSchema = z.object({
  status: z.enum([PROJECT_STATUS.SCHEDULED, PROJECT_STATUS.IN_PROGRESS, PROJECT_STATUS.COMPLETED]),
  comment: text(1000).optional(),
});

const projectProgressSchema = z.object({
  progressPercent: z.number().int('must be a whole number').min(0).max(100).optional(),
  budgetUtilized: z.number().min(0, 'cannot be negative').max(1e12, 'is too large').optional(),
  comment: text(1000).optional(),
});

const listProjectsSchema = z.object({
  department: optionalParam(z.enum(DEPARTMENT_VALUES)),
  status: optionalParam(z.enum(PROJECT_STATUS_VALUES)),
  priority: optionalParam(z.enum(PRIORITY_VALUES)),
  search: optionalParam(text(100)),
  ...paging(20, 1000),
});

module.exports = { createProjectSchema, updateProjectSchema, projectStatusSchema, projectProgressSchema, listProjectsSchema };
