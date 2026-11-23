# Private Activity Center

The existing invitation and settings remain in place. `/activity` and `/api/activity` require the existing owner identity check. No analytics links or private data are served on the public invitation.

The invitation records first-party activity automatically with a small visible disclosure and an off switch. A stored opt-out is respected, including in other open tabs. Disabling clears the browser analytics identifier; enabling again starts a new identifier. No location APIs, IP addresses, referrers, raw user agents, typed text, clipboard contents, advertising scripts, screen recordings or fingerprint hashes are collected by this application.

A random UUID in first-party local storage recognises return browsers for up to 180 days. It cannot identify a person, span separate origins, or survive storage removal/private browsing. Each document load creates a new session; a back/forward-cache restore resumes its existing session. Existing visit/Yes records and totals are retained without invented historical detail. Maybe Later events are supported if that control is reintroduced; no Maybe Later button was added to the invitation.

Device information is parsed conservatively from passive browser-provided fields. Exact iPhone models and reduced/frozen OS/model versions remain Unknown. Screen resolution is reported in CSS pixels. Network type is never inferred from effective speed. Heartbeats report every 15 seconds while visible and focused. Active time stops when hidden, unfocused, or after 60 seconds without interaction. Visibility/pagehide beacons improve final delivery, but end times remain estimates and network/browser shutdown can lose the final update.

Cumulative active time and sequence numbers tolerate late/out-of-order requests. Event UUIDs deduplicate retries. Named interaction labels are allowlisted. Client timestamps are bounded; active duration cannot exceed elapsed sharing time. Analytics are approximate, browser-reported measurements, not proof of anyone's identity, intent or physical device.

Migration `0002_analytics` appends visitor, session and event tables in the existing D1 database. It does not modify or delete old activity/settings records. Sites applies the migration during publication. The Activity Center shows the latest 100 sessions and up to 200 recent events per session; all-time counts remain available.

## Verify locally

Run `npm run build`, `npm test`, and `npm run validate`. Run `PORT=4176 node scripts/preview.mjs` for a local preview with an isolated SQLite file. The local preview simulates owner authentication only for the private routes; production continues to use the platform's authenticated owner headers.
