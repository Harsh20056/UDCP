const { z } = require('zod');
const { FEEDBACK_CATEGORIES } = require('../config/constants');
const { text, requiredText } = require('./common');

const feedbackSchema = z.object({
  // Empty means feedback about the portal in general
  projectId: z.union([z.literal(''), z.string().uuid()]).nullish(),
  category: z.enum(Object.keys(FEEDBACK_CATEGORIES)).default('SUGGESTION'),
  name: text(100).optional(),
  email: text(254).email().nullish(),
  phone: text(20).nullish(),
  message: requiredText(1, 2000),
});

module.exports = { feedbackSchema };
