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

## Forward-only card-save capability (Worker first)

This Worker can be released with the existing frontend unchanged. The public
`/health?cardSaveProtocol=1` response reports `saveCheckpointProtocol: 1` and
`cardSaveProtocol: 1` and `cardSaveRouteProtocol: 1`; this is deployment evidence,
not client negotiation. The frontend must establish those versions via
authenticated `/auth/me?cardSaveProtocol=1`, then use only
`/save-protocol/v1/slots/:slot` for protected GET/PUT/DELETE. Send
`cardSaveProtocol=1` on checkpoint reads and `cardSaveProtocol: 1` plus the
expected checkpoint on a PUT or DELETE. Do not fall back to `/saves/:slot`:
an older Worker returns 404 on the versioned path without touching data.
Normal authenticated account and checkpoint protections still apply.
Unmarked rows keep legacy API behavior and plain/compressed storage.

There is no D1 schema or configuration change. The first save containing
ranked stock/sockets, an album or deck, or a party's active deck is atomically
stored with a sticky `rt-card-v1:` prefix in the same envelope column. Old
clients cannot read, write, or delete that marked slot. The same CAS statement
keeps the marker if a capable client later withdraws every card. Unsupported future
card-row prefixes fail closed for both v1 and legacy clients; compression
policy remains independent. Keep the existing explicit CAS behavior even when
the global save-conflict flag is off.

Release the Worker by itself first; verify both capabilities and an authorized
disposable-account cross-device matrix. Do not enable ranked/album/deck actions
until the frontend integrates negotiation, current-checkpoint confirmation, and
the compatible browser storage path. After any marked row is written, do not
restore an older Worker or frontend that cannot read that content. Fix forward.

The cloud marker cannot stop an already loaded old browser from writing its
legacy local backup after a local-only restore. Before enabling protected card
actions, the frontend must durably isolate protected primary/backup and overflow
copies under a versioned key that an old writer never touches, while using the
same logical account/slot writer lock. Once a protected device copy exists,
reconciliation must not silently prefer or upload a legacy fallback. Keep
unconfirmed changes/export available without replacing either protected copy.

This Worker does not activate any new reward IDs. If a future release adds IDs
that an earlier protocol-1 reader cannot parse, add an explicit newer capability
or coordinate the supported reader before those IDs can ever enter a save.
Cover minted, socketed, escrowed, and collected copies in the marker policy;
guard loot generation in both the foreground and offline simulation, not
only menu buttons. Do not ship reward activation merely because the original
rank/album/deck capability is present.
