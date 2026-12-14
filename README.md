<img src="https://netlicensing.io/img/netlicensing-stage-twitter.jpg">

# Labs64 NetLicensing / Zapier Integration

[![CI - Zapier Tests](https://github.com/Labs64/NetLicensing-Zapier/actions/workflows/ci-zapier-tests.yml/badge.svg)](https://github.com/Labs64/NetLicensing-Zapier/actions/workflows/ci-zapier-tests.yml)

[Labs64 NetLicensing](https://netlicensing.io) is a first-class solution in the Licensing as a Service (LaaS) sector. Based on open standards, it provides a cost effective, integrated and scalable platform for software vendors and developers who want to concentrate on their product’s core functionality instead of spending resources on developing an own license management software.

## Integrations

You can use Zapier to do Labs64 NetLicensing Automation.
Please refer to the NetLicensing triggers, searches and actions available at [Zapier](https://zapier.com/apps/netlicensing).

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

## Contributing

See [CONTRIBUTING](CONTRIBUTING.md).

## Bugs and Feedback

For bugs, questions and discussions please use the [GitHub Issues](https://github.com/Labs64/NetLicensing-Zapier/issues).

## License

[Apache License 2.0](LICENSE)
