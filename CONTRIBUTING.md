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

The live run does not create or change transactions, send e-mails, change
payment methods or create API Keys.

`NETLICENSING_LIVE_WEBHOOK=1 npm run test:live` also waits for a real webhook
of **New License**. It takes minutes, and the payload goes to webhook.site, so
use test data only.

To run one step by hand, use `npm run invoke` (see
[README](README.md#run-it-locally)).

Every operation of the REST API has one visible step. `test/operations.test.js`
lists them with the request each sends; add a row there for a new one.

How the code is organised and what must not change is in [AGENTS.md](AGENTS.md).

## Release

### Versions

| Change | Version |
|---|---|
| fix | `patch` |
| new trigger, action, optional field | `minor` |
| removed or renamed key, new required field | hide the old one and add a new key |

Zapier [migrates users only within one major version](https://docs.zapier.com/integrations/manage/versions).
A new major, typed as `1.0.0`, reaches new Zaps only: users of the old one update
their Zaps by hand. Skip `migrate` in steps 4 and 5 for its first release.

### Steps

1. Merge to `main`. Do not change the version in `package.json`: the workflow
   does.
2. Run the **Zapier - Release** workflow on `main` with `patch`, `minor` or a
   version. It refuses a number that already has a tag, uploads to Zapier, then
   commits the version, tags it and creates a GitHub pre-release. Nothing changes
   for users.

   The workflow installs the Zapier CLI of the `zapier-platform-core` version,
   and only packages published at least a week earlier: right after upgrading
   the core, wait that long.

   Write the release notes in **New**, **Fixed** and **Behaviour change**: they
   are the only copy. The form on GitHub takes one line, so for more use:

   ```sh
   gh workflow run zapier-release.yml -f version=patch -F release_notes=@notes.md
   ```

   Without notes GitHub generates them from the pull requests: edit them after.
3. Test in Zapier with a real account. Keep the Zaps on and their runs: Zapier
   looks for one successful run of every visible trigger, search and action.

   | Kind | Test |
   |---|---|
   | Triggers | New Licensee, New License, Payment Transaction Processed, Warning Level Changed |
   | Searches | every search in README's table; Find Product and Find Licensee also as Find or Create |
   | Actions | every action in README's table |

   For each trigger, cause the event in NetLicensing and check that the Zap ran:
   only this shows that NetLicensing reaches Zapier.

   The first release with these steps also hides **New Product**, **New Licensee
   (Polling)** and both **Activate or Deactivate** actions, which `validate`
   reports as C001. Run a Zap made with each of them on the new version too.
4. Migrate yourself first, then promote. `OLD` is the version users are on.
   `promote` stops unless `CHANGELOG.md` has a heading for the version, so add it
   for this step and do not commit it:

   ```sh
   git pull
   VERSION=$(node -p "require('./package.json').version")
   OLD=$(npx zapier-platform-cli@19.4.0 versions --format=json | jq -r '.[] | select(.State=="promoted").Version')
   npx zapier-platform-cli@19.4.0 migrate "$OLD" "$VERSION" --user=you@example.com
   printf '\n## %s\n\nhttps://github.com/Labs64/NetLicensing-Zapier/releases/tag/%s\n' "$VERSION" "$VERSION" >> CHANGELOG.md
   npx zapier-platform-cli@19.4.0 promote "$VERSION"
   git restore CHANGELOG.md
   gh release edit "$VERSION" --prerelease=false --latest
   ```

   Then remove the note in README's Quickstart that says what Zapier offers until then.

5. Move the others in steps, and check the log in between:

   ```sh
   npx zapier-platform-cli@19.4.0 migrate "$OLD" "$VERSION" 10
   npx zapier-platform-cli@19.4.0 logs --type=bundle --status=error
   npx zapier-platform-cli@19.4.0 migrate "$OLD" "$VERSION" 100
   ```

To withdraw a version, promote the previous one. To retire a version, use
`deprecate` with a date at least three weeks ahead: Zapier e-mails its users.

### If the workflow fails

| Failed at | State | Do |
|---|---|---|
| tests or upload | nothing is committed or tagged | fix it and run again |
| commit, tag or push | Zapier has the version, GitHub does not | run again with the same version number, not `patch` |
| the GitHub pre-release | the tag exists | `gh release create <version> --verify-tag --prerelease --generate-notes` |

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
