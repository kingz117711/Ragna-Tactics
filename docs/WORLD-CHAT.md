# Shared World Chat
The existing in-game World tab can now display a shared channel for signed-in
accounts. Public messages use each account's verified username. Current GMs
are tagged in gold; the server controls the role and clients cannot claim it. The sender never
identifies the account on its own. Existing World notes and loot logs remain local;
none are imported into the shared chat. Guild, Whisper and Friends keep their existing UI and behavior.

Messages are plain text, one line, 1–200 characters, at most one per account per
four seconds. Scrollback and stored history have room for the latest 50 messages. The API
never returns a message aged 24 hours or older; open clients reconcile the
feed regularly. New posts prune expired rows, and a scheduled sweep every
minute removes expired rows even while the channel is idle. GMs can confirm removal of a shared message;
a full feed refresh reconciles removals within about a minute while open.
Polling is incremental, about every six seconds, only when a signed-in
player's World tab is open in the foreground. Shared messages are not included in cloud saves or
exports. This is a small shared social channel, not multiplayer combat.

## Staging and rollout
Keep the production Worker unchanged until staging is verified. Apply
`cloudflare/world-chat.sql` only to the database bound to the **staging** Worker
first. It is additive and idempotent, and doesn't edit existing tables.
Deploy the staged Worker and enable `WORLD_CHAT_ENABLED=1` there. This flag
advertises and enables the protected endpoint. Enable `WORLD_CHAT_RETENTION=1`
and add the [Cloudflare Cron Trigger](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
`* * * * *` (every minute) to that Worker; do not remove unrelated schedules.
The scheduled handler uses the timestamp index and still removes expired
messages if posting is later paused.
Point a separate Pages build at the staging Worker in `src/account-config.js`
and its CSP in `public/_headers`; ordinary branch previews still point at
the production account Worker, so don't sign real accounts into those for this
test. Test two disposable accounts, GM moderation, disabled-state fallback,
and that original saves don't contain World posts. Enable production only
after reviewing those results. Setting the flag off disables the feature
without changing player saves. Leave retention on to clear any messages still stored.
