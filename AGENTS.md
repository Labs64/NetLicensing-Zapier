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
| `lib/<object>.js` | Path, sample, output and input fields of one object |
| `lib/steps.js` | The steps that work the same way for every object |
| `resources/<object>.js` | The steps of one object, built from the two above |
| `lib/webhook.js` | Webhook triggers: subscribe, unsubscribe, payload |
| `authentication.js` | API Key authentication |
| `triggers/`, `searches/`, `creates/` | Definitions with code of their own, one per file; search-or-creates are in `index.js` |
| `test/app.test.js` | Unit tests, HTTP mocked with nock |
| `test/operations.test.js` | One row per REST operation: its step and request |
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
  npm scripts run a pinned version with `npx`. The release workflow installs the
  version of `zapier-platform-core`, without install scripts, before the deploy
  key is set.
- `overrides` in `package.json` lifts the `semver` that `zapier-platform-core`
  pins to a patched one (GHSA-rfgr-cjwv-66j6). Remove it once core depends on
  7.8.6 or later.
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

Read the live page before relying on it: these change, and memory of them goes
stale. Each Zapier page also exists as Markdown (add `.md`), and
<https://docs.zapier.com/llms.txt> lists them all.

| For | Source |
| --- | --- |
| CLI and app schema | [CLI overview](https://docs.zapier.com/integrations/build-cli/overview) |
| Webhook triggers | [Hook triggers](https://docs.zapier.com/integrations/build/cli-hook-trigger) |
| How polling tells records apart | [Deduplication](https://docs.zapier.com/integrations/build/deduplication) |
| Automated checks | [Integration checks](https://docs.zapier.com/platform/publish/integration-checks-reference) |
| Publishing | [Publishing requirements](https://docs.zapier.com/platform/publish/integration-publishing-requirements) |
| Wording and design | [Build guidelines](https://docs.zapier.com/integrations/publish/integration-build-guidelines) |
| Listing and logo | [Branding guidelines](https://docs.zapier.com/integrations/publish/branding-guidelines) |
| Keys and versions | [Change keys](https://docs.zapier.com/integrations/manage/change-keys), [Versions](https://docs.zapier.com/integrations/manage/versions), [Promote](https://docs.zapier.com/integrations/manage/promote) |
| Platform changes | [Platform news](https://docs.zapier.com/platform/news), [zapier-platform releases](https://github.com/zapier/zapier-platform/releases) |
| Operations and behaviour | [REST API wiki](https://netlicensing.io/wiki/restful-api) |
| Paths, parameters, fields | [OpenAPI spec](https://netlicensing.io/NetLicensing-API/v2.x/netlicensing.yaml) |
| Response structure and types | [Context schema 2.1 (XSD)](https://go.netlicensing.io/schema/context/netlicensing-context-2.1.xsd), written for XML; the client uses JSON |
| Webhook events and payloads | [Notifications](https://netlicensing.io/wiki/notifications) |
| API Key roles | [Security](https://netlicensing.io/wiki/security) |
| Client library | [NetLicensingClient-javascript](https://github.com/Labs64/NetLicensingClient-javascript) |

The related [n8n node](https://github.com/Labs64/n8n-nodes-netlicensing) is the
reference for NetLicensing behaviour and wording.

If the NetLicensing sources disagree with each other or with the service, check
against the demo account and report the difference; do not guess.

## Zapier standards

Every change keeps these true. The linked pages win over this summary.

- `npm run validate` shows no errors and no publishing tasks. The connection
  label names the vendor (D003) and must never show the API Key.
- Keys, labels and fields of released versions stay (see Rules).
- Labels are in Title Case. Trigger descriptions start with "Triggers when",
  search descriptions with "Finds", and all end with a period.
- A search that finds nothing returns an empty list.
- Every visible operation has a sample and output fields that cover it, and a
  required entity number has a dropdown.
- A webhook trigger also lists records, in the shape the webhook gives.
- A new version is tested with one successful Zap run of every visible trigger,
  search and action before it is promoted (CONTRIBUTING.md).

`test/standards.test.js` checks what code can show; add a test there for a new
rule.

## Staying up to date

Before a release, and whenever asked to review the integration:

1. Compare the OpenAPI spec and the wiki with the operations, input and output
   fields and samples: new, changed or removed paths, parameters, values and
   numeric or boolean fields.
2. Re-read the Zapier checks, publishing requirements and platform news for new
   requirements and dates.
3. Check `npm outdated`, and the pinned `zapier-platform-cli` version in
   `package.json`, which must match `zapier-platform-core`.
4. Report the gaps with their source. Fix only what was asked.

## Adding or changing an operation

1. Look up the request in the REST API wiki and the OpenAPI spec.
2. Write a failing test in `test/app.test.js` or, for a new operation,
   `test/operations.test.js`.
3. Add or change the step in `resources/` (or `triggers/`, `searches/`,
   `creates/`), and register a new file in `index.js`.
4. Extend `test/live/demo.js`, then update the tables in `README.md` and the test
   table in CONTRIBUTING.md.

## Known traps

Seen on the demo account or in the client, December 2026.

- Add only what the sources of truth document.
- A missing entity answers 400 with `NotFoundException`, not 404.
- The API returns every value as a string. The client turns text such as "007" or
  "false" into numbers and booleans, so records take the raw text (`toRecord`).
- An empty `active` is stored as `false`: never send one.
- Lists are sorted by number unless asked otherwise, so a new entity can be on
  any page. A page holds at most 100.
- Only paging and sorting are documented filters. NetLicensing ignores many
  others, such as `email`, `name` and `number`, and returns everything: custom
  filters are compared in the app.
- A dry run still creates an unknown licensee, with its automatic licenses, when
  `productNumber` allows it.
- A MultiFeature module is `valid` even when none of its features is.
- A payment method comes with the secrets of the payment provider, such as
  `stripe.accessToken`: return only the declared fields.
- `warningLevelSummary` of a licensee lists every module by level.
- Zapier's HTTP log censors by key name, so it would keep the values of
  `stripe.accessToken` and other keys that come as name and value pairs. Keep
  `skipHttpPatch` on, and do not send NetLicensing requests with `z.request`,
  which is logged regardless.
- No `LICENSEE_CREATED` call arrived for licensees created through the API.
- `LICENSE_CREATED` does not name the license if its template has no price.
- A transfer deletes the source licensee. The wiki does not say so.
- A product module with the PricingTable model needs a `skudef` custom property.
- `nock` 15 passes a `Request` to a reply function, not `(uri, body)` as its
  README says.

## Ask a human first

- `zapier-platform push`, `promote`, `migrate`, `deprecate` and the release
  workflow.
- Calls that create, change or delete data in a real NetLicensing account.
- Never commit API keys or deploy keys.

## Superpowers

Write specs and plans under `.superpowers/` (git-ignored), not `docs/`.
