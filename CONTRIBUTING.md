# Contributing

## Develop

Requires Node.js 22.

```sh
npm ci
npm run check        # lint, unit tests, zapier validate
npm run test:live    # the integration against a real account
```

`validate` compares with the published version once you are logged in:
`npx zapier-platform-cli login`.

`test:live` uses the public demo account and deletes what it creates. API Keys
of the demo account may only read products, so the run signs in as `demo`. To
test API Key authentication end to end, copy `.env.example` to `.env` and add a
key of your own test account.

How the code is organised and what must not change is in [AGENTS.md](AGENTS.md).

## Release

1. Set the version in `package.json` (stay within the major version, or users
   cannot be migrated) and update `CHANGELOG.md`. Merge to `master`.
2. Upload: run the **Zapier - Push version** workflow, or `npm run zapier:push`.
   This changes nothing for users.
3. Test the new version in a private Zap with a real account: connect, then run
   each trigger, search and action.
4. Migrate yourself first, then promote:

   ```sh
   npx zapier-platform-cli migrate 0.9.4 0.10.0 --user=you@example.com
   npx zapier-platform-cli promote 0.10.0
   ```

5. Move the others in steps (`migrate 0.9.4 0.10.0 10`, then `100`), and check
   `npx zapier-platform-cli logs` in between.

### Set up once

In the GitHub repository, create the environment `zapier` with the secret
`ZAPIER_DEPLOY_KEY`, a deploy key from the Zapier developer platform.
