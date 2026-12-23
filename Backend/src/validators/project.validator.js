const { z } = require('zod');
const { DEPARTMENT_VALUES, PRIORITY_VALUES, PROJECT_STATUS } = require('../config/constants');

const createProjectSchema = z.object({
  name: z.string().min(3).max(200),
  department: z.enum(DEPARTMENT_VALUES),
  description: z.string().min(10),
  budget: z.number().positive(),
  startDate: z.string().refine((date) => !isNaN(Date.parse(date)), {
    message: 'Invalid date format',
  }),
  endDate: z.string().refine((date) => !isNaN(Date.parse(date)), {
    message: 'Invalid date format',
  }),
  priority: z.enum(PRIORITY_VALUES),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    address: z.string().optional(),
    roadName: z.string().optional(),
  }),
  assignedOfficer: z.string().optional(),
  // Later stages are only reached through the approval workflow
  status: z.enum([PROJECT_STATUS.DRAFT, PROJECT_STATUS.SUBMITTED]).optional(),
});

// Strict, so trying to set the stage, spending or progress here is refused
const updateProjectSchema = z.object({
  name: z.string().min(3).max(200).optional(),
  department: z.enum(DEPARTMENT_VALUES).optional(),
  description: z.string().min(10).optional(),
  budget: z.number().positive().optional(),
  startDate: z.string().refine((date) => !isNaN(Date.parse(date)), {
    message: 'Invalid date format',
  }).optional(),
  endDate: z.string().refine((date) => !isNaN(Date.parse(date)), {
    message: 'Invalid date format',
  }).optional(),
  priority: z.enum(PRIORITY_VALUES).optional(),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    address: z.string().optional(),
    roadName: z.string().optional(),
  }).optional(),
  assignedOfficer: z.string().optional(),
}).strict();

module.exports = { createProjectSchema, updateProjectSchema };
