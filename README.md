<a href="https://netlicensing.io"><img src="https://netlicensing.io/img/netlicensing-stage-twitter.jpg" alt="Labs64 NetLicensing"></a>

# NetLicensing Integration for Zapier

Official [Zapier](https://zapier.com) integration for [Labs64 NetLicensing](https://netlicensing.io), a Licensing as a Service platform for software vendors.

[![CI](https://github.com/Labs64/NetLicensing-Zapier/actions/workflows/zapier-ci.yml/badge.svg?branch=master)](https://github.com/Labs64/NetLicensing-Zapier/actions/workflows/zapier-ci.yml)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Zapier](https://img.shields.io/badge/Zapier-NetLicensing-FF4F00?logo=zapier&logoColor=white)](https://zapier.com/apps/netlicensing/integrations)
[![Wiki](https://img.shields.io/badge/Documentation-Wiki-AB6543.svg)](https://netlicensing.io/wiki/zapier)

| When | Use |
|---|---|
| a customer pays in your shop or CRM | **Find or Create Licensee**, then **Create License** |
| a customer should buy or renew | **Create Token** of type Shop, then send its Shop URL |
| your software needs a license check | **Validate Licensee** |
| a payment is refunded | **Deactivate License** |
| a license is running out | trigger **Warning Level Changed** |

## Install

Nothing to install: choose [NetLicensing on Zapier](https://zapier.com/apps/netlicensing/integrations). This page describes the next release; until then Zapier offers an older version that lacks some of it.

## Quickstart

1. Add the action **Validate Licensee** to a Zap and connect your account with your [API key](#connect).
2. Choose your customer in **Licensee Number**.
3. Turn on **Dry Run** and test the step.

**All Modules Valid** says whether the customer may use every product module, and **Any Module Valid** whether at least one. A Multi-Feature module counts only if at least one of its features is licensed.

## Connect

Create an API key in the [NetLicensing Console](https://ui.netlicensing.io/#/settings) and give it the least powerful [role](https://netlicensing.io/wiki/security) that works:

| Role | For |
|---|---|
| `ROLE_APIKEY_LICENSEE` | validation, license transfer, promo codes, Shop and Action tokens, reading products and licenses, getting a licensee |
| `ROLE_APIKEY_ANALYTICS` | also reading the other records (not tokens, notifications or payment methods), reports, pricing tables, order confirmations |
| `ROLE_APIKEY_OPERATION` | also changing licensees and licenses, obtaining bundles |
| `ROLE_APIKEY_MAINTENANCE` | also changing products, modules, license templates and bundles |
| `ROLE_APIKEY_ADMIN` | everything, including event triggers, tokens, notifications, payment methods and changing transactions |

Dropdowns need a role that may list those records; otherwise type the number.

## Searches and Actions

| Resource | Searches | Actions |
|---|---|---|
| Product | Find one or many, Find Promo Code Discount | Create, Update, Delete |
| Product Module | Find one or many, Find Pricing Table | Create, Update, Delete |
| License Template | Find one or many | Create, Update, Delete |
| Licensee (your customer) | Find one (by number or email) or many | Create, Update, Delete, Activate, Deactivate, Validate, Transfer Licenses |
| License | Find one or many | Create, Update, Delete, Activate, Deactivate |
| Bundle | Find one or many | Create, Update, Delete, Obtain |
| Token (shop link, API key, action) | Find one or many | Create, Delete |
| Transaction | Find one or many | Create, Update, Send Order Confirmation (sends a real email) |
| Notification (webhook) | Find one or many | Create, Update, Delete |
| Payment Method | Find one or many | Update |
| Report | Find Report Data | |
| Reference lists | Find Countries, Currencies, License Types, Licensing Models | |

**Find Product** and **Find Licensee** can also create what they do not find.

## Triggers

**New License**, **New Licensee**, **Warning Level Changed** and **Payment Transaction Processed** are webhooks: NetLicensing calls Zapier.

- They need an Admin key. Turning a Zap on registers a [notification](https://netlicensing.io/wiki/notifications) in your account, and turning it off removes it. Your plan limits their number.
- Each event costs one API call, because the record is read again from NetLicensing, which does not sign its notifications.
- NetLicensing may deliver a notification twice or not at all, and may not send **New Licensee** for licensees created through its API.
- **New License** needs a license template with a price; 0 is enough.

## Validation

Some [licensing models](https://netlicensing.io/wiki/licensing-models) need input. Add it under **Module Parameters**, with the number of the product module:

| Licensing model | Parameters |
|---|---|
| Floating | Session ID and Action (check out or check in) |
| Node-Locked | Node Secret, if the module's secret mode is Client |
| Pay-per-Use | Used Quantity (records uses) or Reserve Quantity, never both |

- A validation can start a trial or use up sessions and quota. **Dry Run** prevents that.
- An unknown licensee is created, also in a dry run, if you set the product and it allows auto-creation.
- Reuse a result until its `ttl` to save API calls. A change takes effect at the next validation.

## Good to know

- **Update** changes only the fields you fill in. To clear a custom property, give it an empty value.
- A search for many returns one record with `count` and `results`, up to **Limit** (100 by default, at most 1,000). If a field that narrows it is filled from a step that returned nothing, the search stops instead of returning everything.
- NetLicensing documents only a few list filters. The live API also applies the parent numbers these searches offer (checked on 2026-12-22), so they are sent too. Any other property is compared here after reading the list, which takes more requests. Use **Custom Filters** for those. **Find Licensee** by email reads your whole list in the same way, up to 10,000 entries.
- To make **Create License** safe to repeat, set **Number** to an ID of your source, such as the payment ID: a second run then fails instead of creating another license.
- A license takes its price and currency from the template.
- **Transfer Licenses** needs a source licensee that is marked for transfer. NetLicensing deletes the source afterwards.
- **Force Cascade** on a delete also deletes everything that depends on the record. Deleting cannot be undone.
- A pricing table needs a `skudef` custom property on its product module.
- The number of an API key token *is* the key. **Create Token** and **Find Token** return it, so it appears in the Zap history; **Find Tokens** shows only its end.
- Payment methods are returned without the payment provider's credentials.

## Errors

You see NetLicensing's own message, with a hint for these:

| Status | Meaning |
|---|---|
| 400 | invalid request, or the record does not exist |
| 401, 403 | wrong API key, or its role is too limited. A 403 without a message means the request was blocked, for example for a local webhook address |
| 402 | your plan does not include the operation |
| 429 | too many requests; it says nothing about the license. Zapier retries by itself |

## Development

Zapier runs integrations only in its cloud, so there is no Docker Compose setup. Tests run locally, and `npm run invoke` runs a single step against a real account. See [CONTRIBUTING](CONTRIBUTING.md).

## Related

- [NetLicensing REST API](https://netlicensing.io/wiki/restful-api)
- [NetLicensing node for n8n](https://github.com/Labs64/n8n-nodes-netlicensing)
- [NetLicensing integration for Make](https://github.com/Labs64/NetLicensing-Make)
- [NetLicensing piece for Activepieces](https://github.com/Labs64/NetLicensing-Activepieces)

## Support

Report bugs and ask questions in [GitHub Issues](https://github.com/Labs64/NetLicensing-Zapier/issues).

## License

[Apache License 2.0](LICENSE). Built and maintained by [Labs64](https://www.labs64.com).
