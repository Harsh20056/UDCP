const { z } = require('zod');
const { text, requiredText } = require('./common');

const approveSchema = z.object({
  comment: text(1000).optional(),
});

const rejectSchema = z.object({
  comment: requiredText(10, 1000),
});

module.exports = { approveSchema, rejectSchema };
