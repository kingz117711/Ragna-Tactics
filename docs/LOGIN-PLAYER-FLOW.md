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

Apply the additive D1 registration migration and verify the updated
Worker before deploying the production Pages client. See
[Cloudflare setup](CLOUDFLARE.md). The prior registration route doesn't
enforce these rules, so do not ship only the new frontend.
