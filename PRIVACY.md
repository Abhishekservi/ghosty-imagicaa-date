# Privacy review for the GitHub export

## Kept intentionally

- The invitation's nicknames Ghosty / Dumboo and sign-off Buddhu.
- The romantic Hinglish message, tentative 5 December date, and Imagicaa location.
- The already-public Netlify URL and backend URL needed by its proxy routes.
- Non-personal test identities using the reserved `example.test` domain.

These details are visible in the source and on the invitation. This repository is intended to stay private.

## Excluded

- The previous Git history, which contained a full name and a local computer hostname in commit authorship.
- Real owner contact information and hosted environment values. The owner email remains a hosting secret.
- Access tokens, credentials, environment files, local provider state, and real project identity manifests.
- Local databases and visitor activity data.
- Screenshots, Downloads, optional user photos, scratch files, and conversation exports.
- Generated deployment output and downloaded tooling.

The initial GitHub commit uses the account's GitHub no-reply identity instead of the local computer identity.

## Checks

The export is scanned for credential patterns and private local paths before upload. Public activity and settings endpoints are checked without authentication. Regression checks cover owner-only settings/activity access, exact-origin validation, script injection handling, the No-to-Yes gesture guard, celebration cleanup, and reduced-motion behavior. A source scan cannot guarantee that no secret exists anywhere in a hosting provider account; provider-managed secrets are not part of this repository.

The analytics upgrade is included. Production visitor IDs, event histories and device details are runtime database records and are not exported to this repository. Test fixtures contain invented device data only. The public site retains a compact disclosure and an off switch.
