const { z } = require('zod');
const { text, requiredText } = require('./common');

// When the project was last changed, as the approver saw it. Refused if it changed since.
const projectUpdatedAt = z.string('is missing, please refresh the page').datetime('is not valid, please refresh the page');

const approveSchema = z.object({
  projectUpdatedAt,
  comment: text(1000).optional(),
});

const rejectSchema = z.object({
  projectUpdatedAt,
  comment: requiredText(10, 1000),
});

const escalateSchema = z.object({
  comment: requiredText(10, 1000),
});

module.exports = { approveSchema, rejectSchema, escalateSchema };
