const { z } = require('zod');

// Postgres can't store the null character
const text = (max) => z.string().trim().regex(/^[^\0]*$/, 'contains a character that is not allowed').max(max, `must be at most ${max} characters`);
const requiredText = (min, max) => text(max).min(min, `must be at least ${min} characters`);

// Empty query parameters (?status=) count as not given
const optionalParam = (schema) => z.union([z.literal('').transform(() => undefined), schema]).optional();

const paging = (defaultLimit, maxLimit) => ({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(maxLimit).default(defaultLimit),
});

module.exports = { text, requiredText, optionalParam, paging };
