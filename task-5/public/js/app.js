// Level 3 · Task 5 — front end for our own REST API.
// api.js wraps fetch() for /api/tasks; board.js draws the Kanban board.

import { createApi } from './api.js';
import { createBoard, logLine } from './board.js';

const api = createApi('/api/tasks', { onLog: logLine });
const board = createBoard({ api });

board.load();
