# Contributing

## Develop

Requires Node.js 22.20 or newer (`nvm use` picks the version from `.nvmrc`).

```sh
npm ci
npm test             # unit tests with coverage, no network
```

| Command | Runs | Needs |
|---|---|---|
| `npm test` | unit tests and coverage limits | nothing |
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

To run one trigger or action by hand, use
`npx zapier-platform-cli@19.4.0 invoke`.

How the code is organised and what must not change is in [AGENTS.md](AGENTS.md).

## Release

1. Set the version in `package.json` (stay within the major version, or users
   cannot be migrated). Merge to `master`.
2. Upload: run the **Zapier - Release** workflow on `master`. This changes
   nothing for users. The workflow also creates the tag and a GitHub
   pre-release for a new version.
3. Test the new version in a private Zap with a real account: connect, then run
   each trigger, search and action. For **New Licensee** and **New License**,
   turn the Zap on, create one in the Console and check that the Zap ran: only
   this shows that NetLicensing reaches Zapier.
4. Migrate yourself first, then promote:

   ```sh
   npx zapier-platform-cli migrate 0.9.4 0.10.0 --user=you@example.com
   npx zapier-platform-cli promote 0.10.0
   ```

   Then edit the notes of the GitHub release into **New**, **Fixed** and
   **Behaviour change**, and clear **pre-release**.

5. Move the others in steps (`migrate 0.9.4 0.10.0 10`, then `100`), and check
   `npx zapier-platform-cli logs` in between.

### Set up once

In the GitHub repository, create the environment `zapier` with the secret
`ZAPIER_DEPLOY_KEY`, a deploy key from the Zapier developer platform.
