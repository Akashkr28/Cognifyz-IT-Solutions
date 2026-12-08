// Level 3 · Task 6 — the Task 5 board, now behind a login.
// board.js draws the board; this file adds the signed-in user and the admin console.

import { createApi, request } from './api.js';
import { createBoard, logLine } from './board.js';

const $ = (sel, root = document) => root.querySelector(sel);
let me = null;

const api = createApi('/api/tasks', {
  extraParams: () => ({ scope: $('#scopeAll').checked ? 'all' : '' }),
  onLog: logLine,
});

const board = createBoard({
  api,
  // In "every user's tasks" mode, show whose task it is.
  decorateCard(card, task) {
    if (task.owner?.name && String(task.owner.id ?? task.owner._id) !== String(me.id)) {
      $('.owner', card).classList.remove('d-none');
      $('.mini-avatar', card).textContent = task.owner.name[0].toUpperCase();
      $('.owner-name', card).textContent = task.owner.name;
    }
  },
  afterLoad() {
    if (me?.role === 'admin') loadUsers(); // keep the per-user task counts current
  },
});

// ---------- auth ----------
$('#logout').addEventListener('click', async () => {
  await request('POST', '/api/auth/logout', undefined, { onLog: logLine });
  location.replace('/login.html');
});

// ---------- admin console ----------
async function loadUsers() {
  const { data } = await request('GET', '/api/admin/users', undefined, { onLog: logLine });
  $('#usersBody').replaceChildren(
    ...data.map((u) => {
      const row = document.createElement('tr');
      row.innerHTML = `<td><div class="d-flex align-items-center gap-2"><span class="mini-user"></span>
        <div class="lh-sm"><div class="fw-semibold small name"></div><div class="text-muted email" style="font-size:.75rem"></div></div></div></td>
        <td><span class="ui-chip count"></span></td><td class="role"></td>`;
      $('.mini-user', row).textContent = u.name[0].toUpperCase();
      $('.name', row).textContent = u.name;
      $('.email', row).textContent = u.email;
      $('.count', row).textContent = `${u.tasks} task${u.tasks === 1 ? '' : 's'}`;
      const role = $('.role', row);
      if (String(u.id) === String(me.id)) {
        role.innerHTML = '<span class="ui-chip tone-warning">admin (you)</span>';
      } else {
        const select = document.createElement('select');
        select.className = 'form-select form-select-sm w-auto';
        select.setAttribute('aria-label', `Role for ${u.name}`);
        select.innerHTML = '<option value="user">user</option><option value="admin">admin</option>';
        select.value = u.role;
        select.addEventListener('change', async () => {
          try {
            await request('PATCH', `/api/admin/users/${u.id}/role`, { role: select.value }, { onLog: logLine });
            ui.toast(`${u.name} is now ${select.value === 'admin' ? 'an admin' : 'a user'}`);
          } catch (err) {
            ui.toast(err.message, 'danger');
            select.value = u.role;
          }
        });
        role.append(select);
      }
      return row;
    })
  );
}

$('#scopeAll').addEventListener('change', board.load);

async function boot() {
  const { user } = await request('GET', '/api/auth/me', undefined, { onLog: logLine }).catch(() => ({}));
  if (!user) return location.replace('/login.html');
  me = user;
  $('#userName').textContent = user.name;
  $('#greetName').textContent = user.name.split(' ')[0];
  $('#userInitial').textContent = user.name[0].toUpperCase();
  $('#userEmail').textContent = user.email;
  $('#userRole').textContent = user.role;
  if (user.role === 'admin') $('#adminPanel').classList.remove('d-none');
  document.body.classList.remove('loading');
  board.load();
}

boot();
