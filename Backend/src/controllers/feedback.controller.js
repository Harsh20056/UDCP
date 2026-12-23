const feedbackService = require('../services/feedback.service');

async function submit(req, res, next) {
  try {
    await feedbackService.createFeedback(req.body);
    return res.status(201).json({ message: 'Feedback submitted successfully. Thank you!' });
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    return res.json(await feedbackService.listFeedback(req.query, req.user));
  } catch (err) {
    next(err);
  }
}

async function review(req, res, next) {
  try {
    return res.json(await feedbackService.reviewFeedback(req.params.id, req.user));
  } catch (err) {
    next(err);
  }
}

module.exports = { submit, list, review };
