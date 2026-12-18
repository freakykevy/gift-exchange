# 🎁 Gift Exchange

A secret gift exchange (Secret Santa / Monito Monita) web app with a blind name draw.

- **Accounts:** email + password sign-in (passwords hashed with bcrypt, sessions in httpOnly cookies).
- **Rooms:** any signed-in user can create a room and share its 6-character code.
- **Organizer:** add, edit, delete names, unlink a claimed name, reset the draw, delete the room.
- **Blind draw:** pairings are chosen and stored on the server. Each person can only ever fetch their own pick, and the organizer cannot see anyone else's.
- **Database:** SQLite through libSQL: a local file on your computer, or a free hosted Turso database online.

## 1. Run it on your computer

Requires [Node.js](https://nodejs.org) 20 or newer (the LTS download is fine).

```bash
npm install
npm start
```

Open http://localhost:3000, create an account, then press **Create room**.
The database file is created automatically at `data/gift.db` on first run.

For development with auto-restart: `npm run dev`. To check everything still works: `npm test`.

## 2. Settings

Copy `.env.example` to `.env` or set the same variables on your host.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port to listen on |
| `DATABASE_URL` | empty | Turso URL for hosting (empty = local file) |
| `DATABASE_AUTH_TOKEN` | empty | Turso token |
| `DB_FILE` | `./data/gift.db` | Local SQLite file (no Turso) |
| `SESSION_DAYS` | `30` | How long a login lasts |

## 3. Put it online for free (GitHub + Vercel + Turso)

Vercel runs the app, Turso stores the data (Vercel can't keep files, so the database must live elsewhere), and GitHub holds the code.

**A. Database (Turso, free)**
1. Sign up at https://turso.tech and create a database.
2. Copy its URL (looks like `libsql://your-db-name.turso.io`).
3. Create a token for it and copy it. Keep both values private.
The app creates its own tables the first time it runs.

**B. GitHub**
1. Create a new repository on https://github.com (Private is fine).
2. Upload everything in this folder (drag the files into the browser), then **Commit changes**.
   `package.json`, `package-lock.json`, `api`, `server`, `public` and `vercel.json` must be at the top level.

**C. Vercel**
1. Sign in at https://vercel.com with GitHub, click **Add New → Project**, and import the repo.
2. Framework Preset: **Other**. Leave build settings empty.
3. Under **Environment Variables** add `DATABASE_URL` and `DATABASE_AUTH_TOKEN` with the Turso values.
4. Click **Deploy**. Open the `https://….vercel.app` link, create your account, then create a room and share the link and code.

Every later push to GitHub redeploys automatically, and GitHub Actions runs the tests (`.github/workflows/ci.yml`).

Notes: the first request after a quiet period can be a little slow (cold start). The login rate limit is kept in memory per server instance, so on Vercel it is only a soft limit.

## Project layout

```
server/
  index.js                 Server class: wires everything and starts Express
api/index.js               Vercel entry (serverless function)
vercel.json                Vercel routing and security headers
  config.js                Settings from environment variables
  errors.js                HttpError
  db/Database.js           SQLite connection + table definitions
  repositories/            UserRepo, RoomRepo, PickRepo: all SQL lives here
  services/
    AuthService.js         Register, login, sessions
    ExchangeService.js     Rooms, names, claims, the blind draw
  middleware/              AuthMiddleware, RateLimiter
  routes/                  auth.js, rooms.js (HTTP only, no logic)
public/
  index.html, css/styles.css
  js/app.js                App controller (state, actions, polling)
  js/api.js                ApiClient: the only code that calls the server
  js/dom.js                DOM helpers, confetti, snow
  js/views/                AuthView, HomeView, RoomView
test/smoke.js              End-to-end test on an in-memory database
```

Layers: **routes → services → repositories → database**. To move to MongoDB or PostgreSQL, rewrite `db/` and `repositories/` only.

## API (all JSON, all under `/api`)

| Method & path | Who | What |
|---|---|---|
| `POST /auth/register`, `/auth/login`, `/auth/logout`; `GET /auth/me` | anyone | Accounts |
| `GET /rooms` | user | Rooms I organize / joined |
| `POST /rooms` `{name}` | user | Create a room |
| `POST /rooms/join` `{code}` | user | Join by code |
| `GET /rooms/:id` | member | Room, names, my pick |
| `POST /rooms/:id/claim` `{personId}` | member | Claim my name |
| `POST /rooms/:id/draw` | member | Blind draw (idempotent) |
| `POST /rooms/:id/people` `{names}` | organizer | Add names |
| `PATCH/DELETE /rooms/:id/people/:pid` | organizer | Rename / delete |
| `DELETE /rooms/:id/people/:pid/claim` | organizer | Unlink a claimed name |
| `POST /rooms/:id/reset`, `DELETE /rooms/:id` | organizer | Reset draw / delete room |

## Security notes

- Passwords are hashed (bcrypt). Login and register are limited to 10 attempts per 15 minutes per IP (in memory; use a reverse proxy rate limit if you run several servers).
- Session cookies are `httpOnly`, `SameSite=Lax`, and `Secure` in production. Mutating requests must be JSON.
- The server stores who drew whom, so whoever has access to the database file or server could read it. Don't share the file.
- There is no email verification or password reset yet.
