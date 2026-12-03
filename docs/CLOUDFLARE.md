# Cloudflare setup — accounts, cloud saves, and Pages hosting

Ragna Tactics runs in two layers:

| Layer | What it is | Where |
|---|---|---|
| **Game (static)** | The whole game as static files (`dist/`) | Cloudflare Pages |
| **Accounts API** | Register/login + per-slot cloud saves | Cloudflare Worker + D1 (`cloudflare/`) |

The game is **fully cloud**: every player registers a real account
against the Worker. There are no guest or device-local accounts — the
login screen only offers cloud registration and login, and it needs the
Worker (or the local dev API, see §5) to sign in.

> **Honest limits:** cloud saves are per-account storage, not
> authoritative anti-cheat. A player can edit their own save envelope,
> so never trust cloud saves for leaderboards, trading, or a
> multiplayer economy. That needs server-side simulation later
> (see [Architecture](ARCHITECTURE.md)).

## 1. Deploy the game to Pages

```sh
npm run build          # produces dist/
npx wrangler pages deploy dist --project-name ragna-tactics
```

Or connect the GitHub repo in the Cloudflare dashboard (Pages →
Create → Connect to Git, build command `npm run build`, output `dist`).
`dist/_headers` (from `public/_headers`) ships security + cache headers
automatically. No `_redirects` is needed — the game is a single page.

## 2. Deploy the accounts Worker (optional but recommended)

Prerequisite: `npm i -g wrangler` and `wrangler login`.

```sh
cd cloudflare
wrangler d1 create ragna-tactics-db        # copy the database_id it prints
wrangler d1 execute ragna-tactics-db --file=schema.sql
```

Paste the real `database_id` into `cloudflare/wrangler.toml`, then:

```sh
wrangler deploy
```

Note the Worker URL it prints, e.g.
`https://ragna-tactics-api.yourname.workers.dev`.

## 3. Point the game at the Worker

The Worker URL is **baked into the game** in `index.html`
(`window.__RAGNA_API__`), so the login screen auto-connects and players
never type a backend address. To point the game at a Worker, edit that
line in `index.html` to your Worker URL and redeploy (or leave it
blank to use same-origin `/api` if the Worker serves the site).

The login screen probes `/health` and shows whether the cloud server
is connected. An advanced **Backend URL** field remains as an escape
hatch for moving the Worker; the choice is saved on the device
(`ragna-tactics:api-base`).

Register an account, then check the **☁ Cloud server connected**
message. Saves sync every minute (plus on every order, Save now, and
logout). If the Worker is unreachable, the login screen reports it and
sign-in is blocked — the game does not fall back to local accounts.

## 4. GM accounts

GM access comes from the account's `is_gm` flag in D1:

```sql
UPDATE users SET is_gm = 1 WHERE username = 'yourname';
```

That account gets the GM tab + console (top-bar **GM** button or the
`` ` `` key) in game, plus the GM panel from Settings. GM tools are
**server-gated**: the button, console, shortcut and settings entry
exist only while the signed-in account carries the flag — there is no
client-side `?gm=1` opt-in. Set up the GM account in D1 as above
before handing it out.

## 5. Local development

```sh
npm start              # game at http://localhost:5173
cd cloudflare && wrangler dev   # Worker at http://localhost:8787
```

`npm start` also serves a same-origin dev account API under `/api`
(in-memory, process-lifetime only) so the cloud-only login flow can be
exercised without a deployed Worker — leave the Backend URL at `/api`.
A dev-only GM account (`gmtest` / `gmtest123`) is seeded there so GM
gating can be tested locally; the Worker has no such seeding. To test
against the real Worker instead, point the Backend URL at
`http://localhost:8787`. Automated tests boot straight into the game
with a synthetic test session; add `?login=1` to force the login
screen.

## API reference

| Route | Auth | What |
|---|---|---|
| `GET /health` | — | `{ ok: true }` |
| `POST /auth/register` | — | Create account, returns `{ username, token, isGm }` |
| `POST /auth/login` | — | Returns `{ username, token, isGm }` |
| `POST /auth/logout` | Bearer | Invalidates the session |
| `GET /auth/me` | Bearer | `{ username, isGm }` |
| `GET /saves` | Bearer | `{ saves: { slot: { savedAt, updatedAt } } }` |
| `GET /saves/:slot` | Bearer | `{ envelope, savedAt }` (slot 1–3) |
| `PUT /saves/:slot` | Bearer | Store `{ envelope }` (max 2 MB) |
| `DELETE /saves/:slot` | Bearer | Delete that slot's cloud save |

Passwords use PBKDF2-HMAC-SHA256 (100k iterations, 16-byte salt) on
both client and Worker. Sessions are 30-day bearer tokens.
