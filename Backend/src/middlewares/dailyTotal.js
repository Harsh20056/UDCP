const { Op } = require('sequelize');
const { Feedback, User } = require('../models');

const DAY = 24 * 60 * 60 * 1000;

/**
 * Limits what everyone together can add in 24 hours, so a flood from many addresses can't fill
 * the database. Counted from the saved rows, so a restart doesn't reset it.
 */
function dailyTotal(model, limit, message) {
  return async (req, res, next) => {
    try {
      const count = await model.count({ where: { createdAt: { [Op.gt]: new Date(Date.now() - DAY) } } });
      if (count >= limit) return res.status(429).json({ message });
      next();
    } catch (err) {
      next(err);
    }
  };
}

const registerTotal = dailyTotal(User, 100, 'Too many accounts were created today. Please try again tomorrow.');
const feedbackTotal = dailyTotal(Feedback, 200, 'We received too much feedback today. Please try again tomorrow.');

module.exports = { registerTotal, feedbackTotal };
