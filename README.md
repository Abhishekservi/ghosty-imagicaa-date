# Ghosty / Dumboo — Imagicaa date invitation

A mobile-first lavender invitation with original ghost/chick illustrations, playful Hinglish copy, a moving No button, an intentional Yes gesture, and a short celebration. The date reveal includes “Probably 5th December? 🥺”.

Live invitation: https://a-little-surprise-from-buddhu.netlify.app

## Run locally

Use Node.js 22.13 or later. No npm dependencies are needed.

```sh
npm run build
npm run validate
npm test
npm start
```

Open http://127.0.0.1:4174. The preview database stays in ignored `.local/`. Local admin access uses a fixed test identity and the preview server binds only to loopback. Never deploy the preview server.

## Source

- `app/index.html`: visitor page, illustrations, editor UI, and browser interactions.
- `worker/index.js`: production Worker, owner authorization, settings, and activity endpoints.
- `drizzle/`: schema-only D1 migrations.
- `scripts/`: build, validation, preview, and regression checks.
- `netlify.toml`: the existing Netlify routes.

## Hosting

The public Netlify site proxies the existing public Sites backend. `/admin` and `/activity` redirect to that backend for owner sign-in. Saved edits and anonymous activity remain in its D1 database. Pushing to this repository does not automatically change the live site.

Configure `TRACKING_OWNER_EMAIL` as a server-side secret and `PUBLIC_INVITATION_URL` as the exact HTTPS public invitation origin. The Worker needs a D1 binding named `DB`. Do not put the owner's email or any credentials in browser code.

For Sites publication, create an ignored `.openai/hosting.json` from `.openai/hosting.example.json` and let the Sites tools supply the project identity. The example is sufficient for local builds and tests, but has no hosted project ID. Preserve the existing provider identities when updating the live site.

For Netlify publication, run the official Netlify CLI from this directory and deploy `netlify/public` using this configuration. Link the existing Netlify project; avoid creating an unrelated replacement. Its local `.netlify/` state is intentionally ignored.

## Personalization and privacy

Use the protected `/admin` page to change live details. The nicknames, message, date, and location are intended public invitation content. Optional photo URLs become visible to visitors if configured. Disclosed first-party analytics start automatically with an off switch. Random browser identifiers, device/connection details when available, estimated active time, and named interactions are stored in the private Activity Center; IP addresses, screen recordings, and keystrokes are not stored by this application. Hosting providers may maintain their own service logs.

See [PRIVACY.md](PRIVACY.md) for the export review.

See [ANALYTICS.md](ANALYTICS.md) for data fields, timing estimates and limitations.
