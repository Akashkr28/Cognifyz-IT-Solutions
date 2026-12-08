// Same REST contract as Task 5, now backed by MongoDB and protected:
//   - every route needs a logged-in user (requireAuth in server.js)
//   - users only see and change their own tasks
//   - admins may pass ?scope=all to list everyone's tasks and may change any task

const express = require('express');
const mongoose = require('mongoose');
const Task = require('../models/Task');

const router = express.Router();
const FIELDS = ['title', 'description', 'status', 'priority', 'dueDate'];
const SORTS = { createdAt: 'createdAt', priority: 'priorityRank', dueDate: 'dueDate', title: 'title' };

const pick = (body) => Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f] === '' && f === 'dueDate' ? null : body[f]]));
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Ownership filter: an admin may act on any task, a user only on their own.
const scopeFor = (user, id) => (user.role === 'admin' ? { _id: id } : { _id: id, owner: user._id });

router.param('id', (req, res, next, id) =>
  mongoose.isValidObjectId(id) ? next() : res.status(404).json({ error: 'Task not found' }));

router.get('/', async (req, res, next) => {
  try {
    const { status, priority, q, sort = '-createdAt', scope } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const filter = {};
    if (!(scope === 'all' && req.user.role === 'admin')) filter.owner = req.user._id;
    if (status) filter.status = String(status);
    if (priority) filter.priority = String(priority);
    if (q) {
      const rx = new RegExp(escapeRegex(String(q)), 'i');
      filter.$or = [{ title: rx }, { description: rx }];
    }

    const field = SORTS[String(sort).replace(/^-/, '')] || 'createdAt';
    const direction = String(sort).startsWith('-') ? -1 : 1;

    const [data, total] = await Promise.all([
      Task.find(filter)
        .sort({ [field]: direction, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('owner', 'name email'),
      Task.countDocuments(filter),
    ]);
    res.json({ data, meta: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) } });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const task = await Task.findOne(scopeFor(req.user, req.params.id)).populate('owner', 'name email');
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.json({ data: task });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const task = await Task.create({ ...pick(req.body || {}), owner: req.user._id });
    res.status(201).location(`/api/tasks/${task.id}`).json({ data: task });
  } catch (err) {
    next(err);
  }
});

async function update(req, res, next, { replace }) {
  try {
    const body = pick(req.body || {});
    if (replace) {
      // PUT replaces the whole resource: missing fields fall back to defaults.
      Object.assign(body, { description: '', status: 'todo', priority: 'medium', dueDate: null, ...body });
    } else if (!Object.keys(body).length) {
      return res.status(422).json({ error: 'Validation failed', errors: { _: 'Send at least one field to update.' } });
    }
    const task = await Task.findOneAndUpdate(scopeFor(req.user, req.params.id), body, { new: true, runValidators: true });
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.json({ data: task });
  } catch (err) {
    next(err);
  }
}

router.put('/:id', (req, res, next) => update(req, res, next, { replace: true }));
router.patch('/:id', (req, res, next) => update(req, res, next, { replace: false }));

router.delete('/:id', async (req, res, next) => {
  try {
    const task = await Task.findOneAndDelete(scopeFor(req.user, req.params.id));
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
