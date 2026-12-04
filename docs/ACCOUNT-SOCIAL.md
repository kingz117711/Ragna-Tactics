# Account Friends and Whisper

Deploy the additive `cloudflare/account-social.sql` migration after `schema.sql`. It reuses the staging Friends tables and adds private messages, rate counters and SQLite triggers. Reapplying it does not backfill or modify saves, registration, sessions or account profiles. Do not import local friend notes. Existing World Chat is separate and is unchanged.

- Default off. Pilot with `ACCOUNT_SOCIAL_ROLLOUT=allowlist` and server-only comma-separated internal account IDs in `ACCOUNT_SOCIAL_ALLOWLIST`. A public rollout needs explicitly setting `ACCOUNT_SOCIAL_ROLLOUT=public`. These are deployment settings, not client claims. In pilot, new requests reach other pilot accounts only.
- Signed-in supported accounts receive `accountSocial: true` from `/auth/me`; existing Worker bearer authentication remains the sole source of account identity.
- Test in staging with two eligible synthetic accounts and a non-eligible account before enabling anything. Exercise request, accept, sending both ways, blocking, and account switching. Use responses by username; never retrieve email, presence, or a token from social responses.
- Use the existing scheduled handler for `purgeExpiredWhispers` after the migration. It removes rows beyond 30 days physically; reads also enforce the age independently of scheduling. Configure and verify the scheduled purge before advertising physical expiration. Turning off a feature flag does not clear storage.
- Friends lists are bounded to 100 friends and 100 pending requests per direction; each account can add at most 200 blocks. A cross-invite does not approve friendship: the actual recipient must explicitly accept the pending request.
- Both sides must be friends and neither can be blocked to send/read. Blocking or removing a friend permanently deletes the current private conversation in the same SQLite statement. Unblocking never restores a friendship. Re-friending begins a new thread.
- Threads retain the latest 100 messages, age-filtered to 30 days, with 30 per page. Messages are private from other players, not end-to-end encrypted; the service's database stores text. Render text as text, never HTML.
- Sending is limited per account to 20 attempts per fixed minute, and creating requests to 10 attempts per five-minute window; unknown destinations and blocked pairs consume the same quota and return the same generic error. No username search or suggested contacts is exposed.

## API

- `GET /social/friends`: `{friends, incoming, outgoing, blocked}`; each array contains `{username, createdAt}`. Only the reader's own block list is visible.
- `POST /social/friends`: `{action, username}`. Actions: `request`, `accept`, `decline`, `cancel`, `remove`, `block`, `unblock`. Success returns the same list snapshot.
- `GET /social/whispers?username=ExactName&before=123`: `{messages, nextBefore}`; the optional cursor is exclusive. Messages are chronological on each page, and the cursor is null when there are no older items.
- `POST /social/whispers`: `{username, text}`, trimmed input of at most 500 Unicode code points; response status 201 returns `{message}`. A message contains `{id, from, text, createdAt}`.
- Timestamps are Unix milliseconds. Responses are private/no-store; 429 includes `Retry-After` seconds. A wrong, blocked, unauthorized or unavailable conversation uses the same generic response.
