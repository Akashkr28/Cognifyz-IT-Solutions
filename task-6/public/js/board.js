// board.js: the Kanban UI. It talks to the server only through the `api`
// object it is given (see api.js), so the same file works for Tasks 5 and 6.
// Uses ui.toast / ui.confirm from ui.js and Bootstrap's Modal.

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const STATUS_ORDER = ['todo', 'in-progress', 'done'];
const STATUS_LABEL = { todo: 'To do', 'in-progress': 'In progress', done: 'Done' };
const PRIORITIES = ['low', 'medium', 'high'];

// One line in the "API calls" console.
export function logLine({ method, url, status, ms }) {
  const line = document.createElement('div');
  line.innerHTML = `<span class="dim">${new Date().toLocaleTimeString()}</span> <span class="m">${esc(method)}</span> ${esc(url)} → <span class="${status >= 400 ? 'bad' : 'ok'}">${status}</span> <span class="dim">${ms}ms</span>`;
  $('#apiLog').prepend(line);
  const n = $('#apiCount');
  if (n) n.textContent = Number(n.textContent || 0) + 1;
}

export function createBoard({ api, decorateCard, afterLoad } = {}) {
  const modal = new bootstrap.Modal('#taskModal');
  const form = $('#taskForm');
  const filters = { q: $('#q'), priority: $('#priority'), sort: $('#sort') };
  let tasks = [];

  function showError(message) {
    const box = $('#error');
    box.textContent = message;
    box.classList.toggle('d-none', !message);
  }

  function dueChip(dueDate, status) {
    if (!dueDate) return '';
    const due = new Date(`${dueDate}T23:59:59`);
    const overdue = status !== 'done' && due < new Date();
    const text = due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return `<span class="ui-chip ${overdue ? 'overdue' : ''}" title="Due ${esc(due.toLocaleDateString())}">${overdue ? '⚠ Overdue · ' : '📅 '}${esc(text)}</span>`;
  }

  function taskCard(task) {
    const priority = PRIORITIES.includes(task.priority) ? task.priority : 'medium';
    const card = document.createElement('article');
    card.className = `card task-card p-${priority} ${task.status === 'done' ? 'is-done' : ''}`;
    card.draggable = true;
    card.tabIndex = 0;
    card.innerHTML = `
      <div class="card-body p-3">
        <div class="d-flex align-items-start gap-2 mb-1">
          <h3 class="card-title mb-0 flex-grow-1"></h3>
          <div class="actions" role="group" aria-label="Task actions">
            ${task.status !== 'todo' ? '<button class="btn btn-ghost" data-action="back" title="Move back" aria-label="Move back">←</button>' : ''}
            ${task.status !== 'done' ? '<button class="btn btn-ghost" data-action="forward" title="Move forward" aria-label="Move forward">→</button>' : ''}
            <button class="btn btn-ghost" data-action="edit" title="Edit" aria-label="Edit">✎</button>
            <button class="btn btn-ghost text-danger" data-action="delete" title="Delete" aria-label="Delete">🗑</button>
          </div>
        </div>
        <p class="desc small text-muted mb-2"></p>
        <div class="d-flex flex-wrap align-items-center gap-2">
          <span class="ui-chip tone-${priority} text-capitalize"><span class="ui-dot"></span>${priority}</span>
          ${dueChip(task.dueDate, task.status)}
          <span class="owner d-none ms-auto"><span class="mini-avatar"></span><span class="owner-name"></span></span>
        </div>
      </div>`;
    // User text goes in with textContent, never innerHTML, so it cannot inject HTML.
    $('.card-title', card).textContent = task.title;
    const desc = $('.desc', card);
    if (task.description) desc.textContent = task.description;
    else desc.remove();
    card.dataset.id = task.id;
    decorateCard?.(card, task);
    return card;
  }

  function renderStats() {
    const count = (s) => tasks.filter((t) => t.status === s).length;
    const done = count('done');
    const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
    $('#statTotal').textContent = tasks.length;
    $('#statProgress').textContent = count('in-progress');
    $('#statOverdue').textContent = tasks.filter((t) => t.dueDate && t.status !== 'done' && new Date(`${t.dueDate}T23:59:59`) < new Date()).length;
    $('#statDone').textContent = `${pct}%`;
    $('#completionBar').style.width = `${pct}%`;
  }

  function render() {
    document.querySelectorAll('.board-col').forEach((col) => {
      const items = tasks.filter((t) => t.status === col.dataset.status);
      $('.count', col).textContent = items.length;
      const list = $('.list', col);
      list.replaceChildren(...items.map(taskCard));
      if (!items.length) {
        list.innerHTML = `<div class="ui-empty"><span class="ui-empty-icon">${col.dataset.status === 'done' ? '🎉' : '🗒'}</span>Drop a task here</div>`;
      }
    });
    renderStats();
  }

  async function load() {
    try {
      const { data } = await api.list({ q: filters.q.value.trim(), priority: filters.priority.value, sort: filters.sort.value, limit: 50 });
      tasks = data;
      showError('');
      render();
      afterLoad?.(tasks);
    } catch (err) {
      showError(`Could not load tasks: ${err.message}`);
    }
  }

  // ---------- create / edit ----------
  function openForm(task) {
    form.reset();
    form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    $('#modalTitle').textContent = task ? 'Edit task' : 'New task';
    form.elements.id.value = task?.id || '';
    if (task) {
      form.elements.title.value = task.title;
      form.elements.description.value = task.description;
      form.elements.status.value = task.status;
      form.elements.priority.value = task.priority;
      form.elements.dueDate.value = task.dueDate || '';
    }
    modal.show();
  }

  $('#newTask').addEventListener('click', () => openForm(null));
  $('#taskModal').addEventListener('shown.bs.modal', () => form.elements.title.focus());

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      title: form.elements.title.value,
      description: form.elements.description.value,
      status: form.elements.status.value,
      priority: form.elements.priority.value,
      dueDate: form.elements.dueDate.value || null,
    };
    const id = form.elements.id.value;
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    try {
      if (id) await api.replace(id, payload); // PUT
      else await api.create(payload); // POST
      modal.hide();
      ui.toast(id ? 'Task updated' : 'Task created');
      load();
    } catch (err) {
      // Show the server's field errors next to the inputs.
      const errors = err.body?.errors || {};
      Object.entries(errors).forEach(([field, message]) => {
        const input = form.elements[field];
        const feedback = form.querySelector(`[data-error="${field}"]`);
        if (input && feedback) {
          input.classList.add('is-invalid');
          feedback.textContent = message;
        }
      });
      if (!Object.keys(errors).length) ui.toast(err.message, 'danger');
    } finally {
      button.disabled = false;
    }
  });

  async function move(task, status) {
    if (!status || status === task.status) return;
    const previous = task.status;
    task.status = status; // optimistic: update the UI first, then tell the server
    render();
    try {
      await api.patch(task.id, { status }); // PATCH
      ui.toast(`Moved to ${STATUS_LABEL[status]}`, 'info', 2000);
    } catch (err) {
      task.status = previous;
      ui.toast(`Could not move the task: ${err.message}`, 'danger');
    }
    load();
  }

  // ---------- card buttons (event delegation) ----------
  $('#board').addEventListener('click', async (e) => {
    const button = e.target.closest('[data-action]');
    if (!button) return;
    const id = button.closest('.task-card').dataset.id;
    const task = tasks.find((t) => t.id === id);

    try {
      switch (button.dataset.action) {
        case 'edit': {
          const { data } = await api.get(id); // GET one, so we edit the latest version
          openForm(data);
          return;
        }
        case 'delete': {
          const ok = await ui.confirm({ title: 'Delete this task?', message: `"${task.title}" will be removed permanently.`, confirmText: 'Delete' });
          if (!ok) return;
          await api.remove(id); // DELETE
          ui.toast('Task deleted', 'info');
          load();
          return;
        }
        case 'forward':
        case 'back': {
          const step = button.dataset.action === 'forward' ? 1 : -1;
          return move(task, STATUS_ORDER[STATUS_ORDER.indexOf(task.status) + step]);
        }
      }
    } catch (err) {
      showError(err.message);
    }
  });

  // ---------- drag and drop between columns ----------
  const board = $('#board');
  const clearOver = () => document.querySelectorAll('.board-col.drag-over').forEach((c) => c.classList.remove('drag-over'));
  board.addEventListener('dragstart', (e) => {
    const card = e.target.closest('.task-card');
    if (!card) return;
    e.dataTransfer.setData('text/plain', card.dataset.id);
    e.dataTransfer.effectAllowed = 'move';
    requestAnimationFrame(() => card.classList.add('dragging'));
  });
  board.addEventListener('dragend', (e) => {
    e.target.closest('.task-card')?.classList.remove('dragging');
    clearOver();
  });
  board.addEventListener('dragover', (e) => {
    const col = e.target.closest('.board-col');
    if (!col) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!col.classList.contains('drag-over')) {
      clearOver();
      col.classList.add('drag-over');
    }
  });
  board.addEventListener('dragleave', (e) => {
    const col = e.target.closest('.board-col');
    if (col && !col.contains(e.relatedTarget)) col.classList.remove('drag-over');
  });
  board.addEventListener('drop', (e) => {
    const col = e.target.closest('.board-col');
    if (!col) return;
    e.preventDefault();
    clearOver();
    const task = tasks.find((t) => t.id === e.dataTransfer.getData('text/plain'));
    if (task) move(task, col.dataset.status);
  });

  // ---------- filters + keyboard shortcuts ----------
  let timer;
  filters.q.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(load, 250);
  });
  filters.priority.addEventListener('change', load);
  filters.sort.addEventListener('change', load);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.activeElement === filters.q) return filters.q.blur();
    const typing = e.target.closest('input, textarea, select, [contenteditable]');
    if (typing || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.modal.show, dialog[open]')) return;
    if (e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      openForm(null);
    } else if (e.key === '/') {
      e.preventDefault();
      filters.q.focus();
    }
  });

  return { load, showError };
}
