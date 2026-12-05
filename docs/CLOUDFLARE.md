# Cloudflare setup — accounts, cloud saves, and Pages hosting

Ragna Tactics runs in two layers:

| Layer | What it is | Where |
|---|---|---|
| **Game (static)** | The whole game as static files (`dist/`) | Cloudflare Pages |
| **Accounts API** | Register/login + one guild save per new account | Cloudflare Worker + D1 (`cloudflare/`) |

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
wrangler d1 execute ragna-tactics-db --file=registration.sql
```

Paste the real `database_id` into `cloudflare/wrangler.toml`, then:

```sh
wrangler deploy
```

For an existing remote database, apply the additive migration before updating
the Worker, using its configured binding:

```sh
cd cloudflare
wrangler d1 execute ragna-tactics-db --remote --file=registration.sql
```

Run the corresponding command with `--local` for local Wrangler tests. The
migration is safe to re-apply: it creates one private table without rewriting
accounts, sessions, or saves. Legacy users can still sign in with their
existing username/password and keep all existing server saves. Newly
registered users have one guild save (slot 1); their email is stored only in
D1, not returned by profiles and not verified or used to send mail.

Note the Worker URL it prints, e.g.
`https://ragna-tactics-api.yourname.workers.dev`.

### Production rollout: card stars, Codex deposits, and decks

Deploy the compatible accounts Worker **before** deploying Pages with the card
features. Verify the authenticated `GET /auth/me` advertises `cardSaveProtocol: 1`.
No D1 schema change or new environment variable is required. Clients that support
the protocol read the server checkpoint and use it on each write, independently
of the older opt-in `SAVE_CONFLICT_GUARD` setting. Until the Worker advertises
support, the game blocks cloud card mutations and will not upload locally imported
ranked/Album/Deck data.

A save that uses these features is marked in-place on its first successful sync.
An old client cannot read, overwrite, or delete a marked slot, even if it presents
the current checkpoint; a newer client with a stale checkpoint must reload as well.
Slots that have never used these features still accept the existing client/API.
Once set, the flag survives withdrawing the last card or undeploying the last deck.
The marker works with plain and compressed saves without adding another D1 row.

Before exposing the feature, test two independent sessions against a disposable
account: retain a pre-update tab, synchronize a ranked/deposited card in the latest
game, and verify the old tab cannot sync or replace it; reload the second latest tab
to recover after a normal checkpoint conflict. Verify the winning save can reopen.
Do not roll the Worker back to a version that predates the marker after any marked
save has been written. Keep the compatible Worker in place and fix forward.

## 3. Point the game at the Worker

The account endpoint comes from the external `src/account-config.js` module,
which can load under Pages' Content-Security-Policy. Pages routes for this
repository use its configured Worker; other hosts default to same-origin
`/api`. To point a build at another authorized Worker, update the source
configuration or set `globalThis.__RAGNA_API__` in trusted deployment/test
code. The login screen never prompts for or stores a backend address.
It probes `/health` and shows whether the account server is connected.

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
exercised without a deployed Worker. The configuration uses `/api`
automatically at localhost. A dev-only GM account (`gmtest` / `gmtest123`)
is seeded there; the Worker has no such seeding. To test against a
separate Worker, change the trusted build/development configuration,
not a browser field. Automated tests boot straight into the game with a
synthetic test session; add `?login=1` to force the login screen.

## API reference

| Route | Auth | What |
|---|---|---|
| `GET /health` | — | `{ ok: true }` |
| `POST /auth/register` | — | Requires `{ username, password, email }`; returns `{ username, token, isGm }` |
| `POST /auth/login` | — | Returns `{ username, token, isGm }` |
| `POST /auth/logout` | Bearer | Invalidates the session |
| `GET /auth/me` | Bearer | `{ username, isGm }`, plus `singlePlayer: true` on newly registered accounts |
| `GET /saves` | Bearer | `{ saves: { slot: { savedAt, updatedAt } } }` |
| `GET /saves/:slot` | Bearer | `{ envelope, savedAt }` (slot 1 for new accounts, 1–3 for legacy accounts) |
| `PUT /saves/:slot` | Bearer | Store `{ envelope }` (max 2 MB) |
| `DELETE /saves/:slot` | Bearer | Delete that slot's cloud save |

Passwords use PBKDF2-HMAC-SHA256 (100k iterations, 16-byte salt) on
both client and Worker. Sessions are 30-day bearer tokens.

### Smaller cloud saves (opt-in)

Cloud sync still updates the latest snapshot for the same player and slot; it
does not append inventory history. Gzip changes the bytes uploaded and stored,
not the autosave schedule, row count, local saves, or save exports. The Worker
stores the versioned gzip payload in the existing `saves.envelope` text column.
Both old JSON rows and compact rows load as the same JSON envelope. A row is
replaced on the next normal compressed save, not by a bulk migration.

Release safely: first deploy and verify the Worker with compact writes disabled.
In a separate test Worker and D1 database, create one dedicated disposable
account. Set both `SAVE_COMPRESSION=gzip-v1` and
`SAVE_COMPRESSION_PILOT_USER_ID="<disposable account's D1 users.id>"`.
Use the canonical positive decimal ID as a string, not the username. The
Worker checks it against the signed-in account both when advertising the
codec and when accepting compressed writes; missing, malformed or mismatched
IDs leave compressed writes unavailable. Leave both variables unset in
production until the operator authorizes a pilot. Optionally set
`SAVE_COMPRESSION_ROLLOUT=pilot` to document the choice; an unset rollout
variable also accepts the exact configured pilot ID. To opt the pilot out,
remove either variable while keeping the current decoder deployed.

Only after explicit approval to enable for every account, keep
`SAVE_COMPRESSION=gzip-v1`, set `SAVE_COMPRESSION_ROLLOUT=public`, and remove
`SAVE_COMPRESSION_PILOT_USER_ID`. The rollout flag alone is insufficient;
a mistyped rollout or simultaneous public and pilot configuration disables
compression. Rollback is removing the codec flag, not replacing the decoder.

For the isolated test, verify a fresh sign-in, save after changing inventory,
and restore on a second browser. Check Worker CPU and D1 metrics. The client only sends compressed
saves when the Worker advertises support, and browsers without the compression
API continue to send plain JSON.

To roll back after enabling, remove the flag and retain a Worker version that
can **read** compact saves. Do not deploy a version that only reads plain JSON
while any compact rows might exist. No SQL change or cleanup is required.
