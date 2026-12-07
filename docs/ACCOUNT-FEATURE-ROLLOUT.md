# Smaller cloud saves, player guilds, and private social tools

This is an additive release against the live World Chat build. The game uses
the existing account Worker, and no new feature is enabled by default. Player
Guilds do not replace the local roster. World Chat keeps its current limit,
expiry, GM labels, and rollout settings. Neither shared nor private messages
are written to the character save, and old local notes and names are not
uploaded or converted into real messages or relationships.

| Feature | Implementation | Pilot | Public enablement |
| --- | --- | --- | --- |
| Compact cloud saves | Existing save slot, lossless gzip. Older rows and browser versions still load. No D1 migration. | `SAVE_COMPRESSION=gzip-v1` plus canonical `SAVE_COMPRESSION_PILOT_USER_ID` assigned to one disposable account. | Codec flag plus `SAVE_COMPRESSION_ROLLOUT=public`, with pilot ID removed. |
| Player Guilds and Guild Chat | Authenticated owner/invite/accept/decline/transfer/leave flow. Current members can talk and can only read messages posted after joining. | Set comma-separated `ACCOUNT_GUILD_PILOT_USER_IDS` for two test accounts. Keep public rollout unset. | `ACCOUNT_GUILD_ROLLOUT=public`. |
| Friends and Whisper | Authenticated requests, accept/decline, remove, block/unblock. Two-way private messaging only between accepted friends who are not blocked. | `ACCOUNT_SOCIAL_ROLLOUT=allowlist` plus a comma-separated `ACCOUNT_SOCIAL_ALLOWLIST` of test IDs. | `ACCOUNT_SOCIAL_ROLLOUT=public`. |

## On Cloudflare

1. Verify the target Worker and D1 binding. On a disposable test database
   use `schema.sql` and `registration.sql` if not already installed.
   Apply `guild.sql`, `guild-chat.sql`, and `account-social.sql` in that order.
   Existing pilot guild/friend tables are reused. No existing save rows or
   accounts are rewritten. On a blank test database also apply `world-chat.sql`
   to compare World Chat behavior.
2. Deploy the Worker first with normal existing bindings and flags preserved.
   Use the existing once-per-minute cleanup trigger and preserve existing
   `ACCOUNT_SOCIAL_RETENTION` and World Chat settings. Guild Chat does not
   use the former `ACCOUNT_GUILD_RETENTION` cutoff; deploy this Worker
   before opening Guilds to all accounts.
3. Use a genuinely isolated frontend and a disposable account Worker/D1
   for the pilot. Confirm which account API a preview actually uses before
   entering credentials. Test three disposable accounts: two on the allowlist and one
   outside. Never test with a real character save. Exercise session isolation,
   guild invitations and leaving, friends and blocking, private messages,
   inventory changes and save restore on another device. Verify World Chat
   remains a distinct channel. Deploy frontend and change the public flags
   only when the release is approved.
4. Guild Chat shows the latest 50 messages since a member joined, without
   World Chat's 24-hour expiry. Whisper keeps the latest 100 per friendship
   for up to 30 days,
   and the interface confirms that removing or blocking a friend removes
   the shared current conversation. Online presence is out of scope.

To roll back, restore the affected rollout flag to its previous setting.
Preserve the current World and Whisper cleanup, Guild history behavior, and
save decoder. Never replace a Worker that has stored compact
saves with one unable to read them. You do not need to drop any tables for
rollback. See [Friends and Whisper API](ACCOUNT-SOCIAL.md) and [Cloudflare save
setup](CLOUDFLARE.md).
