// Admin-only routes. server.js mounts this behind requireAuth + requireRole('admin').

const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Task = require('../models/Task');

const router = express.Router();

router.get('/users', async (req, res, next) => {
  try {
    const [users, counts] = await Promise.all([
      User.find().sort({ createdAt: 1 }),
      Task.aggregate([{ $group: { _id: '$owner', tasks: { $sum: 1 } } }]),
    ]);
    const byOwner = Object.fromEntries(counts.map((c) => [String(c._id), c.tasks]));
    res.json({ data: users.map((u) => ({ ...u.toJSON(), tasks: byOwner[String(u._id)] || 0 })) });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/role', async (req, res, next) => {
  try {
    const { role } = req.body || {};
    if (!['user', 'admin'].includes(role)) return res.status(422).json({ error: 'Role must be user or admin.' });
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'User not found' });
    if (String(req.user._id) === req.params.id) return res.status(400).json({ error: 'You cannot change your own role.' });

    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true, runValidators: true });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ data: user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
