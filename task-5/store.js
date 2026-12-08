// A minimal JSON-file data store so tasks survive a server restart.
// (Task 6 replaces this with MongoDB.)

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FILE = path.join(__dirname, 'data', 'tasks.json');

const seed = () => {
  const now = Date.now();
  return [
    { title: 'Set up Express server', description: 'Install express, add a GET / route.', status: 'done', priority: 'high' },
    { title: 'Design REST endpoints', description: 'GET, POST, PUT, PATCH, DELETE for /api/tasks.', status: 'in-progress', priority: 'high' },
    { title: 'Build the front end', description: 'Fetch tasks and render them with JavaScript.', status: 'todo', priority: 'medium' },
    { title: 'Record demo video', description: 'Show every CRUD operation working.', status: 'todo', priority: 'low' },
  ].map((t, i) => ({
    id: crypto.randomUUID(),
    ...t,
    dueDate: null,
    createdAt: new Date(now - (4 - i) * 3600e3).toISOString(),
    updatedAt: new Date(now - (4 - i) * 3600e3).toISOString(),
  }));
};

function load() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    const tasks = seed();
    save(tasks);
    return tasks;
  }
}

function save(tasks) {
  // Write to a temp file then rename, so a crash never leaves half a JSON file.
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(tasks, null, 2));
  fs.renameSync(tmp, FILE);
}

let tasks = load();

module.exports = {
  all: () => tasks,
  find: (id) => tasks.find((t) => t.id === id),
  create(data) {
    const now = new Date().toISOString();
    const task = { id: crypto.randomUUID(), ...data, createdAt: now, updatedAt: now };
    tasks.push(task);
    save(tasks);
    return task;
  },
  update(id, data) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return null;
    Object.assign(task, data, { updatedAt: new Date().toISOString() });
    save(tasks);
    return task;
  },
  remove(id) {
    const before = tasks.length;
    tasks = tasks.filter((t) => t.id !== id);
    if (tasks.length === before) return false;
    save(tasks);
    return true;
  },
};
