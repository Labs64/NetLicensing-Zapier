---
name: review-checklist
description: Use when reviewing a change to the NetLicensing Zapier integration - risk areas and compatibility promises.
---

# Review checklist

## Compatibility

- Keys, input fields and output fields of released versions stay. `npm run
  validate` reports differences from the published version (C001 to C011).
- `id` is the entity number; Zapier uses it to tell new records from old ones.

## Behaviour

- A search that finds nothing returns `[]`, not an error.
- Empty input fields are not sent; `false` and `0` are.
- A trigger reads every page.

## Security

- `netlicensing-client` leaves `/`, `?`, `#` and dot segments in URL paths
  (get, update, delete): refuse such numbers before the call.

- The API Key reaches only NetLicensing, through the client's context.
- Nothing logs credentials or customer data.
