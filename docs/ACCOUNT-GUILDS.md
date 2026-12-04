# Account guilds MVP

Guilds connect signed-in player accounts, not the adventurers in a save. The
existing roster names, crests, parties and milestones remain local to the player
save. Account guilds have a unique public name and a roster visible to members;
invitations reveal only the guild name to their recipient. There is no global
directory or guild chat in this MVP.

The owner can invite by account username and transfer ownership to an existing
member. An account can belong to one guild at a time. A guild holds up to 30
members. Invites expire after seven days. Members can leave; an owner must
transfer leadership or explicitly disband an otherwise empty guild. The server
derives the acting user from a valid session and never accepts a user ID or role
provided by the client. No account IDs, password information, or email addresses
are returned by the guild route. Private responses are not cached.

## Verify on staging first

1. Use an isolated Worker and staging database, not the live frontend or the
   production Worker/DB. Supply a staging account API base through the existing
   build/deployment configuration. Never use real credentials on a trial API.
2. Apply the existing `cloudflare/schema.sql` and `cloudflare/registration.sql`
   to a blank staging DB, then apply `cloudflare/guild.sql`. For an existing
   staging database, only the additive guild SQL is needed. Deploy
   `cloudflare/worker.js` together with `cloudflare/account-guilds.js` using the
   project Wrangler flow; replacing only worker.js in a single-file editor will
   not include the new module.
3. Run `node --test tests/account-guilds.test.js tests/cloudflare-worker.test.js`.
   Test the deployed staging UI with two disposable accounts: create, invite,
   accept, see distinct player names and roles; transfer, leave, disband.
   Validate that guest access is denied and a second user's invite ID cannot be
   accepted or dismissed. An app built before the DB migration can still sign in
   and use normal saves; only the Guild feature will say it is unavailable.
4. Treat production Worker migration, front-end deployment, and any production
   data access as separate release actions. This patch performs none of them.
