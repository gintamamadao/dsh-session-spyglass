# Changelog

## 0.3.3 — 2026-12-31

- Removed the "mark as read" action from the session-overview panel section; the plugin is now strictly read-only and only displays state and navigates to sessions.
- Completed Chinese/English localization for the bubble, popup panel, session-overview section, ARIA labels, and relative times, following the DSH language setting.
- Added English versions of the package README and detail guide.
- No changes to network access or local persistence: no network requests, and the bubble position remains the only locally stored data.

## 0.3.2 — 2026-12-30

- Tightened plugin descriptions across npm, locales, and the market entry, and refreshed the README and bundled detail guide for accuracy, concision, and readability.

## 0.3.1 — 2026-12-28

- Refresh npm package metadata so the npmjs.com package page displays the packaged README. No functional changes.

## 0.3.0

- Initial release under the npm package name `dsh-session-spyglass` with the brand name **Session Spyglass** (renamed from local `dsh-glance` because that npm name was already taken).
- Standalone pnpm workspace with publishing metadata (`repository`, `files`, `prepack`).
- Same behavior as the previous local 0.3.0 build: session status bubble, five recent sessions, draggable position, keyboard access.
