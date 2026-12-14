# NetLicensing Zapier integration

The official Labs64 NetLicensing integration for Zapier (`Netlicensing`, public).
People's Zaps run on it: do not break them.

## Verify every change

```sh
npm run check       # lint, unit tests, zapier validate
npm run test:live   # against the public demo account; needs network
```

Report a change as done only after `check` passes, and `test:live` too if
requests or responses changed. More detail is in `.claude/skills/`.

## Map

| Path | Contents |
| --- | --- |
| `index.js` | App definition |
| `lib/netlicensing.js` | Client loading, errors, paging. No Zapier definitions |
| `lib/product.js`, `lib/licensee.js`, `lib/license.js` | Shared sample and output fields |
| `lib/webhook.js` | Webhook triggers: subscribe, unsubscribe, payload |
| `authentication.js` | API Key authentication |
| `triggers/`, `searches/`, `creates/` | One Zapier definition per file; search-or-creates are in `index.js` |
| `test/app.test.js` | Unit tests, HTTP mocked with nock |
| `test/standards.test.js` | Zapier's integration checks, as far as code shows them |
| `test/live/demo.js` | The app against the real service |
| `scripts/release-version.js` | The version the release workflow uses |

## Rules

- Trigger, search and create keys, and input and output fields, are stored in
  users' Zaps. Never rename or remove them: hide the old one and add a new one.
- A search-or-create key equals its search key.
- Zapier migrates users only within one major version. Stay on `0.x` unless
  users are meant to update their Zaps by hand.
- HTTP goes through `netlicensing-client`. Load it with `await import()`: its
  published CommonJS entry is missing, so `require` fails.
- Zapier runs Node 22 (`.nvmrc`).
- `zapier-platform-cli` is not a dependency (its tree has audit findings); the
  npm scripts run a pinned version with `npx`.
- New behaviour and bug fixes start with a failing test. `npm test` fails below
  100% of the lines, functions and branches.
- The release workflow sets the version: do not change it in a pull request.
- Release notes live only in GitHub releases. `CHANGELOG.md` only links there;
  see CONTRIBUTING.md for what `promote` needs.
- Errors a user can cause are `z.errors.Error`. Records hold every output field
  (`toRecord`), so that they cover the sample.
- The client puts numbers into the URL path and only applies `encodeURI`: check
  them for `/`, `?`, `#` and dot segments first, and do not encode them again.

## Prose

README, field labels and help, commits, PRs and changelog:

- Clear, plain and short: no marketing, no emoji.
- Every claim matches the code and the live API.
- Labels in Title Case; trigger descriptions start with "Triggers when".
- Commit subjects: imperative, under about 70 characters. The body says what
  changes for a user and why.

## Sources of truth

Read the live page before relying on it.

| For | Source |
| --- | --- |
| Zapier CLI and schema | <https://docs.zapier.com/integrations/build-cli/overview> |
| Changing keys and versions | <https://docs.zapier.com/integrations/manage/change-keys> |
| Publishing requirements | <https://docs.zapier.com/platform/publish/integration-publishing-requirements> |
| NetLicensing operations | <https://netlicensing.io/wiki/restful-api> |
| Paths, parameters, fields | <https://netlicensing.io/NetLicensing-API/v2.x/netlicensing.yaml> |
| Client library | <https://github.com/Labs64/NetLicensingClient-javascript> |

The related [n8n node](https://github.com/Labs64/n8n-nodes-netlicensing) is the
reference for NetLicensing behaviour and wording.

## Ask a human first

- `zapier-platform push`, `promote`, `migrate`, `deprecate` and the release
  workflow.
- Calls that create, change or delete data in a real NetLicensing account.
- Never commit API keys or deploy keys.

## Superpowers

Write specs and plans under `.superpowers/` (git-ignored), not `docs/`.
