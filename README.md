<a href="https://netlicensing.io"><img src="https://netlicensing.io/img/netlicensing-stage-twitter.jpg" alt="Labs64 NetLicensing"></a>

# NetLicensing Integration for Zapier

Official Zapier integration for [Labs64 NetLicensing](https://netlicensing.io), a Licensing as a Service platform for software vendors.

[![CI](https://github.com/Labs64/NetLicensing-Zapier/actions/workflows/ci-zapier-tests.yml/badge.svg?branch=master)](https://github.com/Labs64/NetLicensing-Zapier/actions/workflows/ci-zapier-tests.yml)
[![CodeQL](https://github.com/Labs64/NetLicensing-Zapier/actions/workflows/github-code-scanning/codeql/badge.svg?branch=master)](https://github.com/Labs64/NetLicensing-Zapier/actions/workflows/github-code-scanning/codeql)
[![Zapier](https://img.shields.io/badge/Zapier-NetLicensing-FF4F00?logo=zapier&logoColor=white)](https://zapier.com/apps/netlicensing/integrations)
[![zapier-platform-core](https://img.shields.io/github/package-json/dependency-version/Labs64/NetLicensing-Zapier/zapier-platform-core)](package.json)
[![netlicensing-client](https://img.shields.io/github/package-json/dependency-version/Labs64/NetLicensing-Zapier/netlicensing-client)](https://www.npmjs.com/package/netlicensing-client)
[![Node.js](https://img.shields.io/badge/Node.js-22-5FA04E?logo=nodedotjs&logoColor=white)](.nvmrc)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Wiki](https://img.shields.io/badge/Documentation-Wiki-AB6543.svg)](https://netlicensing.io/wiki/)

Connect your licensing to the other tools you use, without writing code. For example:

| When | Zap |
|---|---|
| a customer pays in your shop | **Find or Create Licensee**, then **Create License** |
| someone signs up through a form | **Create Licensee** |
| **New Licensee** | add the customer to your CRM or mailing list |
| **New Product** | tell your team in chat |

## Quickstart

1. Create an API Key in the [NetLicensing Console](https://ui.netlicensing.io/#/settings).
2. In Zapier, create a Zap and pick **NetLicensing** as a trigger or an action. See [NetLicensing on Zapier](https://zapier.com/apps/netlicensing/integrations).
3. Connect your account with the API Key.
4. Choose the event, fill in the fields and test the step.

This page describes version 0.10.0. Until it is released, Zapier offers 0.9.4, which has no **Create License** action.

## Connect

Zapier asks for a NetLicensing **API Key**. Create one in the [NetLicensing Console](https://ui.netlicensing.io/#/settings) and give it the least powerful [role](https://netlicensing.io/wiki/security) that works:

| Role | For |
|---|---|
| `ROLE_APIKEY_ANALYTICS` | reading: triggers and searches |
| `ROLE_APIKEY_OPERATION` | also creating licensees and licenses |
| `ROLE_APIKEY_MAINTENANCE` | also creating products |

## Triggers

| Trigger | Starts when |
|---|---|
| New Product | a product is created |
| New Licensee | a licensee (your customer) is created |

Zapier checks for new entries on a schedule. Each check reads the whole list, 100 entries per API call and up to 10,000 entries, and every call counts towards your plan's [monthly API calls](https://netlicensing.io/wiki/faq-api-rate-limit).

## Searches

| Search | Finds | Can create if missing |
|---|---|---|
| Find Product | a product by its number | yes |
| Find Licensee | a licensee by its number | yes |

## Actions

| Action | Required | Optional |
|---|---|---|
| Create Product | Name | Version, Number, Active, Licensee Auto-Create, Description, Licensing Info |
| Create Licensee | Product Number | Name, Number, Active, Email, Full Name, Company Name, Address, ZIP, Country |
| Create License | Licensee Number, License Template Number, Active | Number, Name, Price, Currency, Parent Feature, Time Volume, Time Volume Period, Start Date, Quantity, Used Quantity |

Which license fields NetLicensing requires depends on the [license template](https://netlicensing.io/wiki/licensing-models).

To make **Create License** safe to repeat, set **Number** to an ID from your source, such as a payment ID: a second run fails instead of creating another license.

## Errors

| Message | What to do |
|---|---|
| NetLicensing rejected the API Key | reconnect the account with a valid key |
| Check that the role of your API Key allows this operation | use a key with a higher role |
| NetLicensing received too many requests | nothing: Zapier retries |

Other messages come from NetLicensing unchanged.

## Related

- [NetLicensing node for n8n](https://github.com/Labs64/n8n-nodes-netlicensing)
- [NetLicensing Client for JavaScript](https://github.com/Labs64/NetLicensingClient-javascript)
- [REST API reference](https://netlicensing.io/wiki/restful-api)

## Contributing

See [CONTRIBUTING](CONTRIBUTING.md).

## Bugs and Feedback

For bugs, questions and discussions please use the [GitHub Issues](https://github.com/Labs64/NetLicensing-Zapier/issues).

## License

[Apache License 2.0](LICENSE)
