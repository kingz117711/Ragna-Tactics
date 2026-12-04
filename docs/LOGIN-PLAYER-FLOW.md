# One-player account and login flow

- New accounts: usernames have 6–20 ASCII letters, numbers, underscores,
  or hyphens; passwords have 8–64 characters; an email address is required.
  The Worker validates and stores the address privately. This release
  does not verify ownership of the inbox or send mail.
- Existing accounts still sign in with their existing credentials. The
  guild picker is removed. By default the browser resumes the latest
  cloud save, or the newest local save for that same account when no cloud
  save exists. Other old slot records are not merged, overwritten or
  deleted. A new account uses only slot 1. The starting adventurer roster
  and game mechanics are unchanged.
- An animated loading screen stays visible until account and artwork
  loading finish, including offline progress when applicable. The
  animation respects the platform's reduced-motion preference. Failed
  cloud save discovery never starts and uploads an empty replacement.
- Pages preview hosts run a local visual demo and do not send credentials
  to the account API. Local integration tests use the in-memory dev API.

## Production rollout

The production Pages site is `ragna-t.pages.dev`. It is configured to use
the dedicated account Worker at `ragna-tactics-api.kingz117711.workers.dev`.
Binding `DB` points to the dedicated `ragna-tactics-db` in that account.

A fresh database does not contain accounts, sessions, or progress from an
earlier account server. Browser save keys and cached sessions are separated
by account-server origin; old local saves are not overwritten or uploaded
to the new account. Do not remove an earlier database as part of deploying
this app. Any optional account and save migration is a separate operation.

Create the schema and apply the additive registration migration before the
updated Worker is deployed. Verify the Worker and the chosen rollover before
merging the production Pages client. See [Cloudflare setup](CLOUDFLARE.md).


## Browser sign-in lifetime

Sign-in is remembered only within the current tab. Refreshing that tab keeps
the current session; opening a fresh tab or browser session asks for sign-in.
The first visit after this update discards the obsolete persistently stored
sign-in token without changing local saves, backups, or cloud progress.

Browsers can restore a previous tab's session during crash recovery, “continue
where you left off,” or reopening/duplicating tabs. A child window with an opener
can also start with a separate copy of the opener's session storage. The site
cannot reliably distinguish these restored browser sessions from an ordinary
reload. Use **Sign out** on a shared device rather than relying on closing or
restoring a tab. See [browser tab session behavior](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage)
and the [HTML Web Storage standard](https://html.spec.whatwg.org/multipage/webstorage.html#the-sessionstorage-attribute).
