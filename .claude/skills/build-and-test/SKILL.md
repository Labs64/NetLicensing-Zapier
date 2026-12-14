---
name: build-and-test
description: Use when building or testing the NetLicensing Zapier integration - toolchain, commands and what needs care.
---

# Build and test

Node 22 (`.nvmrc`). `npm ci` installs everything.

    npm run lint           # eslint
    npm test               # unit tests, no network
    npm run validate       # Zapier's checks, compared with the published version
    npm run check          # all of the above
    npm run test:live      # the app against a real account
    npm run zapier:build   # build/build.zip, as Zapier would run it

`validate` needs a Zapier login (`npx zapier-platform-cli login`) to compare
with the published version.

## Care needed

- `test:live` creates and deletes entities on the shared public demo account.
- `zapier:push` uploads to the public integration: ask first.
