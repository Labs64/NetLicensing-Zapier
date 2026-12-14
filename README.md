<a href="https://netlicensing.io"><img src="https://netlicensing.io/img/netlicensing-stage-twitter.jpg" alt="Labs64 NetLicensing"></a>

# NetLicensing Integration for Zapier

Official Zapier integration for [Labs64 NetLicensing](https://netlicensing.io), a Licensing as a Service platform for software vendors.

[![CI](https://github.com/Labs64/NetLicensing-Zapier/actions/workflows/zapier-ci.yml/badge.svg?branch=master)](https://github.com/Labs64/NetLicensing-Zapier/actions/workflows/zapier-ci.yml)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Zapier](https://img.shields.io/badge/Zapier-NetLicensing-FF4F00?logo=zapier&logoColor=white)](https://zapier.com/apps/netlicensing/integrations)
[![Wiki](https://img.shields.io/badge/Documentation-Wiki-AB6543.svg)](https://netlicensing.io/wiki/zapier)

Connect your licensing to the other tools you use, without writing code. For example:

| When | Zap |
|---|---|
| a customer pays in your shop | **Find or Create Licensee**, then **Create License** |
| a payment is refunded | **Find Licensee** by email, then **Activate or Deactivate Licensee** |
| someone signs up through a form | **Create Licensee** |
| **New Licensee** | add the customer to your CRM or mailing list |
| **New Product** | tell your team in chat |

## Quickstart

1. Create an API Key in the [NetLicensing Console](https://ui.netlicensing.io/#/settings).
2. In Zapier, create a Zap and pick **NetLicensing** as a trigger or an action. See [NetLicensing on Zapier](https://zapier.com/apps/netlicensing/integrations).
3. Connect your account with the API Key.
4. Choose the event, fill in the fields and test the step.

This page describes version 0.10.1. Until it is released, Zapier offers 0.10.0, which lacks some of it, such as **Dry Run** and the **Product Number** of **Find Licensee**.

## Connect

Zapier asks for a NetLicensing **API Key**. Create one in the [NetLicensing Console](https://ui.netlicensing.io/#/settings) and give it the least powerful [role](https://netlicensing.io/wiki/security) that works:

| Role | For |
|---|---|
| `ROLE_APIKEY_ANALYTICS` | reading: searches and the New Product trigger |
| `ROLE_APIKEY_OPERATION` | also creating licensees and licenses |
| `ROLE_APIKEY_MAINTENANCE` | also creating products |
| `ROLE_APIKEY_ADMIN` | also the New Licensee and New License triggers |

## Triggers

| Trigger | Starts when | How |
|---|---|---|
| New Licensee | a licensee (your customer) is created | NetLicensing calls Zapier |
| New Licensee (Polling) | the same | Zapier checks on a schedule |
| New License | a license is created | NetLicensing calls Zapier |
| New Product | a product is created | Zapier checks on a schedule |

For **New Licensee** and **New License**, turning a Zap on registers a [notification](https://netlicensing.io/wiki/notifications) in your NetLicensing account, and turning it off removes it. The API Key needs `ROLE_APIKEY_ADMIN` for this.

NetLicensing did not call for licensees created through its API, including those of **Create Licensee**. Use **New Licensee (Polling)** for them; it reads your licensee list the way **New Product** reads products.

NetLicensing has no event for new products. Each check of **New Product** reads the whole list, 100 entries per API call and up to 10,000 entries, and every call counts towards your plan's [monthly API calls](https://netlicensing.io/wiki/faq-api-rate-limit). With more than 10,000 products it stops with an error.

NetLicensing calls Zapier for **New Licensee** and **New License**. Each event then costs one API call: the entity is read from NetLicensing rather than taken from the message. For a license whose template has no price, NetLicensing's message does not name the license, and **New License** reports an error.

## Searches

| Search | Finds | Can create if missing |
|---|---|---|
| Find Product | a product by its number | yes |
| Find Licensee | a licensee by its number or email | yes |

A search by email reads your whole licensee list, one API call per 100. If you know the number, use it. Set **Product Number** if you sell several products: otherwise a licensee of any product can match. With more than 10,000 licensees the search by email stops with an error.

## Actions

| Action | Required | Optional |
|---|---|---|
| Create Product | Name | Version, Number, Active, Licensee Auto-Create, Description, Licensing Info |
| Create Licensee | Product Number | Name, Number, Active, Email, Full Name, Company Name, Address, ZIP, Country |
| Create License | Licensee Number, License Template Number, Active | Number, Name, Hidden, Parent Feature, Time Volume, Time Volume Period, Start Date, Quantity, Used Quantity, Max Sessions, Grace Period |
| Validate Licensee | Licensee Number | Product Number, Dry Run |
| Activate or Deactivate Licensee | Licensee Number, Active | |
| Activate or Deactivate License | License Number, Active | |

Which license fields NetLicensing requires depends on the [license template](https://netlicensing.io/wiki/licensing-models). A license gets its price and currency from the template; the **Price** and **Currency** fields of earlier versions are not used.

A Yes or No field also takes `true`, `false`, `yes`, `no`, `1` or `0` from a previous step. Any other value stops the action, because NetLicensing would store it as No.

To make **Create License** safe to repeat, set **Number** to an ID from your source, such as a payment ID: a second run fails instead of creating another license.

**Validate Licensee** returns each product module with its result. It works for licensing models that need no extra input; a deactivated licensee is reported as an error.

A validation can change data: depending on the licensing model it starts a trial, takes a floating session or uses up quota. Turn on **Dry Run** to check without saving anything.

## Errors

| Message | What to do |
|---|---|
| NetLicensing rejected the API Key | reconnect the account with a valid key |
| Check that the role of your API Key allows this operation | use a key with a higher role |
| NetLicensing received too many requests | nothing: Zapier retries |
| Choose Yes or No | map a value such as `true` or `false`, or pick one |
| Your NetLicensing plan does not allow this | a plan limit is reached, for example the number of notifications: free a slot in the Console or upgrade the plan |

Other messages come from NetLicensing unchanged.

## Related

- [REST API reference](https://netlicensing.io/wiki/restful-api)
- [NetLicensing Client for JavaScript](https://github.com/Labs64/NetLicensingClient-javascript)
- [NetLicensing node for n8n](https://github.com/Labs64/n8n-nodes-netlicensing)

## Contributing

See [CONTRIBUTING](CONTRIBUTING.md).

## Bugs and Feedback

For bugs, questions and discussions please use the [GitHub Issues](https://github.com/Labs64/NetLicensing-Zapier/issues).

## License

[Apache License 2.0](LICENSE)
