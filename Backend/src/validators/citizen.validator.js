const { z } = require('zod');
const { text, requiredText } = require('./common');

const feedbackSchema = z.object({
  projectId: text(50).nullish(),
  category: text(50).optional(),
  name: text(100).optional(),
  email: text(254).email().nullish(),
  phone: text(20).nullish(),
  message: requiredText(1, 2000),
});

module.exports = { feedbackSchema };
