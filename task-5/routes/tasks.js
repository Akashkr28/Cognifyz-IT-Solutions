// RESTful routes for the "tasks" resource.
//
//   GET    /api/tasks          list (filter, search, sort, paginate)
//   GET    /api/tasks/:id      read one
//   POST   /api/tasks          create            → 201 + Location header
//   PUT    /api/tasks/:id      replace (all fields required)
//   PATCH  /api/tasks/:id      partial update
//   DELETE /api/tasks/:id      delete            → 204

const express = require('express');
const store = require('../store');

const router = express.Router();

const STATUSES = ['todo', 'in-progress', 'done'];
const PRIORITIES = ['low', 'medium', 'high'];
const PRIORITY_RANK = { low: 1, medium: 2, high: 3 };

// Validate a body. With partial=true only the fields present are checked (PATCH).
function validate(body, { partial = false } = {}) {
  const errors = {};
  const data = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body, k);

  if (!partial || has('title')) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (title.length < 3 || title.length > 100) errors.title = 'Title must be 3–100 characters.';
    else data.title = title;
  }
  if (!partial || has('description')) {
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (description.length > 500) errors.description = 'Description must be at most 500 characters.';
    else data.description = description;
  }
  if (!partial || has('status')) {
    const status = body.status ?? (partial ? undefined : 'todo');
    if (!STATUSES.includes(status)) errors.status = `Status must be one of: ${STATUSES.join(', ')}.`;
    else data.status = status;
  }
  if (!partial || has('priority')) {
    const priority = body.priority ?? (partial ? undefined : 'medium');
    if (!PRIORITIES.includes(priority)) errors.priority = `Priority must be one of: ${PRIORITIES.join(', ')}.`;
    else data.priority = priority;
  }
  if (!partial || has('dueDate')) {
    const due = body.dueDate || null;
    if (due && Number.isNaN(Date.parse(due))) errors.dueDate = 'dueDate must be a valid date (YYYY-MM-DD).';
    else data.dueDate = due;
  }

  if (partial && Object.keys(data).length === 0 && Object.keys(errors).length === 0) {
    errors._ = 'Send at least one field to update.';
  }
  return { data, errors };
}

router.get('/', (req, res) => {
  const { status, priority, q, sort = '-createdAt' } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));

  let items = store.all();
  if (status) items = items.filter((t) => t.status === status);
  if (priority) items = items.filter((t) => t.priority === priority);
  if (q) {
    const needle = String(q).toLowerCase();
    items = items.filter((t) => `${t.title} ${t.description}`.toLowerCase().includes(needle));
  }

  // sort=field or sort=-field (descending)
  const desc = sort.startsWith('-');
  const field = sort.replace(/^-/, '');
  const value = (t) => (field === 'priority' ? PRIORITY_RANK[t.priority] : t[field] ?? '');
  items = [...items].sort((a, b) => (value(a) > value(b) ? 1 : value(a) < value(b) ? -1 : 0) * (desc ? -1 : 1));

  const total = items.length;
  res.json({
    data: items.slice((page - 1) * limit, page * limit),
    meta: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) },
  });
});

router.get('/:id', (req, res) => {
  const task = store.find(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  res.json({ data: task });
});

router.post('/', (req, res) => {
  const { data, errors } = validate(req.body || {});
  if (Object.keys(errors).length) return res.status(422).json({ error: 'Validation failed', errors });
  const task = store.create(data);
  res.status(201).location(`/api/tasks/${task.id}`).json({ data: task });
});

router.put('/:id', (req, res) => {
  if (!store.find(req.params.id)) return res.status(404).json({ error: 'Task not found' });
  const { data, errors } = validate(req.body || {});
  if (Object.keys(errors).length) return res.status(422).json({ error: 'Validation failed', errors });
  res.json({ data: store.update(req.params.id, data) });
});

router.patch('/:id', (req, res) => {
  if (!store.find(req.params.id)) return res.status(404).json({ error: 'Task not found' });
  const { data, errors } = validate(req.body || {}, { partial: true });
  if (Object.keys(errors).length) return res.status(422).json({ error: 'Validation failed', errors });
  res.json({ data: store.update(req.params.id, data) });
});

router.delete('/:id', (req, res) => {
  if (!store.remove(req.params.id)) return res.status(404).json({ error: 'Task not found' });
  res.status(204).end();
});

module.exports = router;
