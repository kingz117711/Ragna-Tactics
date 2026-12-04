# Browser session, saves, and updates

- A fresh game tab asks a cloud player to sign in. The signed-in session
  survives a normal reload in the same tab. Browsers that restore or duplicate
  a tab can restore/copy its session too; use Log out on shared devices. Local
  checkpoints and cloud saves are not cleared.
- The close guard uses the browser's generic leave warning only while eligible
  sign-in progress needs saving. Switching tabs does not open a confirmation.
  Some mobile browsers and process kills never deliver a close event; regular
  checkpoints still protect progress.
- Each cloud sync uploads an envelope and replaces the existing D1 save-slot
  row rather than adding a history row. The Worker still needs to authenticate.
  A fresh example measured about 1 MB before compression; size varies with
  saved state. Opening the game, saving now and logging out can sync outside
  the nominal 60-second autosave. To see actual usage, look at the game D1
  database's Metrics → Row Metrics. Polling for updates is a static Pages file
  and does not use D1. No storage schema changes.
- Pages builds embed their revision in index.html and provide a tiny static
  release.json file. Game tabs that already have the watcher check in the
  foreground and on return to it. A player can defer the prompt; Save & reload
  first checkpoints the game and confirms the cloud write when signed in.
  If saving fails, the game stays on the current build. Players on builds
  older than this feature need to reload once to get the watcher.
- A refresh asks compatible browsers to clear this game's HTTP cache only, then
  loads a versioned page. This does not clear session storage, local saves,
  settings, cookies, or unrelated sites. Source files still revalidate normally.
  The feature requires the normal Pages build, not the development server.

Preview Pages hosts can demonstrate this without a new deployment using
`?skip-login=1&update-preview=1`; that mode uses only the demo save and never
reports a stale revision on the production host. The main asset-index URL is
versioned so it cannot reuse an older immutable manifest.

References: [MDN beforeunload](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event),
[MDN sessionStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage),
[MDN Clear-Site-Data](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Clear-Site-Data),
and [Cloudflare D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).
