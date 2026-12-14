# Contributing

## Develop

Requires Node.js 22.23.4 or newer (`nvm use` picks the version from `.nvmrc`).

```sh
npm ci
npm test             # unit tests with coverage, no network
```

| Command | Runs | Needs |
|---|---|---|
| `npm test` | unit tests, Zapier's rules (`test/standards.test.js`) and full coverage | nothing |
| `npm run lint` | ESLint | nothing |
| `npm run validate` | Zapier's checks | network |
| `npm run check` | the three above | network |
| `npm run test:live` | the integration against a real account | network |
| `npm run test:docker` | lint and unit tests in a Node 22 container | Docker |

CI runs `lint`, `test`, `validate` and `test:live`. To run it by hand, start
**Zapier - CI** under **Actions**, or `gh workflow run zapier-ci.yml --ref <branch>`.

`validate` also compares with the published version once you are logged in:
`npx zapier-platform-cli login`.

`test:live` uses the public demo account and deletes what it creates. API Keys
of the demo account see no products, so the run signs in as `demo`. To test
API Key authentication end to end, copy `.env.example` to `.env` and add a key
of your own test account.

`NETLICENSING_LIVE_WEBHOOK=1 npm run test:live` also waits for a real webhook
of **New License**. It takes minutes, and the payload goes to webhook.site, so
use test data only.

To run one trigger or action by hand, use
`npx zapier-platform-cli@19.4.0 invoke`.

How the code is organised and what must not change is in [AGENTS.md](AGENTS.md).

## Release

### Versions

| Change | Version |
|---|---|
| fix | patch: `0.10.1` |
| new trigger, action, optional field | minor: `0.11.0` |
| removed or renamed key, new required field | hide the old one and add a new key; otherwise a new major |

Zapier migrates users only within one major version, and versions are pushed in
order.

### Steps

1. Set the version in `package.json` and merge to `master`.
2. Run the **Zapier - Release** workflow on `master`. It uploads the version and
   creates the tag and a GitHub pre-release. Nothing changes for users. Edit the
   release notes into **New**, **Fixed** and **Behaviour change**: they are the
   only copy.
3. Test in Zapier with a real account. Keep the Zaps on and their runs: Zapier
   looks for one successful run of every visible trigger, search and action.

   | Kind | Test |
   |---|---|
   | Triggers | New Licensee, New Licensee (Polling), New License, New Product |
   | Searches | Find Product, Find Licensee, each also as Find or Create |
   | Actions | Create Product, Create Licensee, Create License, Validate Licensee, Activate or Deactivate Licensee, Activate or Deactivate License |

   For **New Licensee** and **New License**, create one in the Console and check
   that the Zap ran: only this shows that NetLicensing reaches Zapier.
4. Migrate yourself first, then promote. `promote` stops unless `CHANGELOG.md`
   has a heading for the version, so add it for this step and do not commit it:

   ```sh
   npx zapier-platform-cli@19.4.0 migrate 0.10.0 0.10.1 --user=you@example.com
   printf '\n## 0.10.1\n\nhttps://github.com/Labs64/NetLicensing-Zapier/releases/tag/0.10.1\n' >> CHANGELOG.md
   npx zapier-platform-cli@19.4.0 promote 0.10.1
   git restore CHANGELOG.md
   gh release edit 0.10.1 --prerelease=false --latest
   ```

   Then remove the note in README's Quickstart that says what Zapier offers until then.

5. Move the others in steps (`migrate 0.10.0 0.10.1 10`, then `100`), and check
   `npx zapier-platform-cli@19.4.0 logs --type=http` in between.

To withdraw a version, promote the previous one. To retire a version, use
`deprecate` with a date at least three weeks ahead: Zapier e-mails its users.

### Listing on Zapier

These are settings on the [developer platform](https://developer.zapier.com),
not code. Check them against the
[publishing requirements](https://docs.zapier.com/platform/publish/integration-publishing-requirements).

- Description, in the form "NetLicensing is a ...", without links or the word
  Zapier: "NetLicensing is a licensing service for software vendors to sell,
  manage and validate licenses."
- Square PNG logo of at least 256 px, category, and homepage
  `https://netlicensing.io`.
- An admin of the integration with an e-mail address of the company.
- For reviews: a test account registered with `integration-testing@zapier.com`
  that does not expire and has no trial limits.

### Set up once

In the GitHub repository, create the environment `zapier` with the secret
`ZAPIER_DEPLOY_KEY`, a deploy key from the Zapier developer platform.
