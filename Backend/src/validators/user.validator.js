const { z } = require('zod');
const { text } = require('./common');

// The website sends no comment for either decision
const decideUserSchema = z.object({
  comment: text(1000).optional(),
});

module.exports = { decideUserSchema };
