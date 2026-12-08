# Full Stack Development Internship: All 8 Tasks

Each task is a **separate, runnable project** in its own folder, as the internship brief asks ("make a separate file of each level"). The tasks build on each other: the same ideas get more advanced from one folder to the next.

![Task 6: Task Board with MongoDB, JWT authentication and an admin console](docs/screenshots/task6-admin-board.jpg)

| Level | Task | Folder | Port | What it shows |
|---|---|---|---|---|
| 1 · Beginner | 1. HTML structure & basic server | [task-1](task-1) | 3001 | HTML form → Express `POST` endpoint → page rendered on the server with EJS |
| 1 · Beginner | 2. Inline styles & validation | [task-2](task-2) | 3002 | Inline CSS/JS, client-side **and** server-side validation, in-memory storage, hashed passwords |
| 2 · Intermediate | 3. Advanced CSS & responsive | [task-3](task-3) | 3003 | Multi-section Bootstrap 5 page, transitions, keyframes, 3D flip cards, scroll reveal, mobile layout |
| 2 · Intermediate | 4. Complex validation & DOM | [task-4](task-4) | 3004 | Password-strength meter, live preview, rules shared by client and server, **client-side routing** (History API) |
| 3 · Advanced | 5. REST API & front end | [task-5](task-5) | 3005 | Full CRUD (`GET/POST/PUT/PATCH/DELETE`), filtering/sorting/paging, Kanban UI using `fetch` |
| 3 · Advanced | 6. Database & authentication | [task-6](task-6) | 3006 | **MongoDB** (Mongoose), bcrypt, JWT in httpOnly cookies, per-user data, admin role |
| 4 · Expert | 7. External APIs & OAuth | [task-7](task-7) | 3007 | Open-Meteo + GitHub APIs, **GitHub OAuth 2.0**, rate limiting, timeouts/retries, central error handling |
| 4 · Expert | 8. Advanced server-side | [task-8](task-8) | 3008 | Custom middleware (request id, logging, timing), **BullMQ + Redis** job queue with live progress (SSE), Redis caching |

## Screenshots

Every task has a glass-style UI with a light/dark toggle.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/task1-form.jpg" alt="Task 1: enquiry form rendered with EJS"><br><b>Task 1</b>: HTML form, Express and EJS</td>
    <td width="50%"><img src="docs/screenshots/task2-validation.jpg" alt="Task 2: registration form with live validation"><br><b>Task 2</b>: inline validation with a progress bar</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/task3-hero.jpg" alt="Task 3: landing page hero"><br><b>Task 3</b>: responsive landing page</td>
    <td><img src="docs/screenshots/task3-features-dark.jpg" alt="Task 3: glass feature cards in dark mode"><br><b>Task 3</b>: glass cards in dark mode</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/task4-register-dark.jpg" alt="Task 4: sign-up form with live preview"><br><b>Task 4</b>: complex validation and a live preview</td>
    <td><img src="docs/screenshots/task5-board.jpg" alt="Task 5: drag-and-drop Kanban board"><br><b>Task 5</b>: REST API and drag-and-drop Kanban</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/task6-login-dark.jpg" alt="Task 6: sign-in page"><br><b>Task 6</b>: sign-in (bcrypt + JWT)</td>
    <td><img src="docs/screenshots/task7-apis-dark.jpg" alt="Task 7: weather and GitHub data"><br><b>Task 7</b>: external APIs, OAuth and rate limits</td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/task8-jobs-cache.jpg" alt="Task 8: background jobs and Redis cache"><br><b>Task 8</b>: BullMQ job queue with live progress, plus Redis cache MISS → HIT</td>
  </tr>
</table>

## Prerequisites

- **Node.js 18+** (built and tested on Node 22)
- **MongoDB** for Task 6: `brew services start mongodb-community`
- **Redis** for Task 8: `brew services start redis`

## Running everything

From this top folder:

```bash
npm start            # starts all 8 servers on ports 3001–3008 (Ctrl+C stops them)
npm run task5        # or start just one task
npm run install:all  # (re)install every task's dependencies
```

## Running a task on its own

```bash
cd task-1
npm install
npm start          # or: npm run dev  (restarts when you save a file)
```

Then open `http://localhost:300N` (N = the task number).

Tasks 6–8 also read an optional `.env` file. Copy the example and edit it:

```bash
cp .env.example .env
```

## Notes per task

**Task 2.** Tick *"Skip browser checks"* before submitting to see the **server** reject bad data. Registrations live in memory, so restarting clears them.

**Task 4.** The URL changes (`/register`, `/members`, `/about`) without the page reloading, and back/forward work. `public/js/validators.js` is imported by **both** the browser and `server.js`, so the rules cannot drift apart.

**Task 5.** Data is saved to `data/tasks.json` (re-created with sample tasks if deleted). The dark panel at the bottom logs every API call the page makes. You can also try the API directly:

```bash
curl localhost:3005/api/tasks?status=todo&sort=-priority
```

**Task 6.** The **first account you register becomes the admin**. Admins see a panel listing all users, can switch to "every user's tasks", and can change roles. Normal users only ever see their own tasks: a request for someone else's task gets `404`.

**Task 7.** Works without any keys. To enable **Sign in with GitHub**, create an OAuth App at <https://github.com/settings/developers> with callback URL `http://localhost:3007/auth/github/callback`, then put the client id and secret in `.env`. Signed-in users get GitHub's higher API quota and a higher rate limit. The *"Fire 15 requests at once"* button shows the rate limiter returning `429`.

**Task 8.** By default the job worker runs inside the server process. To run workers separately (as you would in production):

```bash
RUN_WORKER=false npm start      # terminal 1: API only
npm run worker                  # terminal 2+: one or more workers
```

The *"Flaky job"* fails on its first attempt on purpose, to show automatic retry with exponential backoff. Every request is written to `logs/access.log`.

## UI and UX

All 8 tasks share one **glassmorphism** look: frosted, translucent panels over softly drifting colour blobs, the Inter font, an indigo-to-violet accent, and a **light/dark toggle** (it follows the OS setting until you click it, and the choice is remembered).

- `ui.css` / `ui.js` (Tasks 4–8, plus `ui.js` in Tasks 1 and 3) hold the design tokens, the theme switch, toasts and a styled confirm dialog. Each task has its own copy, so every folder still runs on its own.
- Readability and speed: forms and Kanban cards stay nearly solid, and real blur is only used on large panels. If the OS asks for reduced transparency or reduced motion, surfaces turn solid and the blobs stop moving.
- Task 2 keeps **all** of its CSS and JS inline, as that task requires (`views/partials/styles.ejs` is inlined into each page).
- Extras: form-completion bar and segmented controls (Task 2), scroll-progress bar and back-to-top (Task 3), **drag-and-drop Kanban**, stats and keyboard shortcuts `N` / `/` (Tasks 5–6, in `board.js`), a glass sign-in card with a live password checklist (Task 6), and a redesigned weather card (Task 7).

## Ideas for the demo video

1. Open any task and click the moon icon to show dark mode. Task 2: submit an empty form (browser errors), then skip browser checks (server errors).
2. Task 4: type a password and watch the meter. Navigate, then press Back.
3. Task 5: press N to create a task, drag it across columns, and point at the API log.
4. Task 6: log in as admin, then as a second user in a private window, and show they can't see each other's tasks.
5. Task 7: look up a weather city and a GitHub user, then fire 15 requests to hit the rate limit.
6. Task 8: start all three job types, watch the live progress, then click "Slow stats" twice (MISS → HIT).
