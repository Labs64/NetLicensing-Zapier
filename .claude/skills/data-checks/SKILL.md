---
name: data-checks
description: Use when a question needs real NetLicensing API behaviour - how to query the API and the public demo account safely.
---

# Data checks

- API: `https://go.netlicensing.io/core/v2/rest`, `Accept: application/json`.
- The public demo account (`demo` / `demo`) is shared by everyone. For a
  vendor account, ask the user to run the query; never ask for the key in chat.

## Rules

- Reads are free to run.
- Write only entities with numbers you generate (`ZAPIER-DEMO-<kind>-<random>`)
  and delete them in the same session. Transactions cannot be deleted.

## Seen on the demo account (December 2026)

- A missing entity answers 400 with id `NotFoundException`.
- Paging works only as `filter=page=<n>;items=<m>`; at most 100 items.
- Lists were ordered by number, not by creation date.
- Every API Key role may `GET /product`. Keys created on the demo account got
  403 for `/utility/*`, `/licensee` and product creation, `ADMIN` included.
- API Keys created on the demo account see no products in lists.
- `filter=email=...` on `/licensee` is ignored and returns every licensee.
- Webhooks arrive within a minute. `LICENSE_CREATED` holds `entities.License`
  only if the license template has a price.
- No `LICENSEE_CREATED` call arrived for licensees created through the API.
- The account allows 5 notifications (402 beyond that).
