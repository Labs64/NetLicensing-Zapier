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
| a customer pays in your shop | **Find or Create Licensee**, then **Create License** or **Obtain Bundle** |
| a payment is refunded | **Find Licensee** by email, then **Deactivate Licensee** |
| someone signs up through a form | **Create Licensee** |
| **Payment Transaction Processed** | add the sale to a spreadsheet |
| **Warning Level Changed** | e-mail the customer about renewal |

## Quickstart

1. Create an API Key in the [NetLicensing Console](https://ui.netlicensing.io/#/settings).
2. In Zapier, create a Zap and pick **NetLicensing** as a trigger or an action. See [NetLicensing on Zapier](https://zapier.com/apps/netlicensing/integrations).
3. Connect your account with the API Key.
4. Choose the event, fill in the fields and test the step.

This page describes the next release. Zapier may offer an older version until then, which lacks some of it.

## Connect

Zapier asks for a NetLicensing **API Key**. Create one in the [NetLicensing Console](https://ui.netlicensing.io/#/settings) and give it the least powerful [role](https://netlicensing.io/wiki/security) that works:

| Role | For |
|---|---|
| `ROLE_APIKEY_LICENSEE` | Validate Licensee, Transfer Licenses, Shop and Action tokens, finding products, licensees and licenses |
| `ROLE_APIKEY_ANALYTICS` | also Send Order Confirmation, and reading everything but tokens, notifications and payment methods |
| `ROLE_APIKEY_OPERATION` | also changing licensees and licenses, and Obtain Bundle |
| `ROLE_APIKEY_MAINTENANCE` | also changing products, modules, templates and bundles |
| `ROLE_APIKEY_ADMIN` | everything, including changing transactions, finding and deleting tokens, creating API Key tokens, notifications, payment methods and the triggers |

The dropdowns list records, so the key needs a role that may list them. With a smaller role, type the number.

## Triggers

All triggers are webhooks: NetLicensing calls Zapier when something happens.

| Trigger | Starts when |
|---|---|
| New Licensee | a licensee (your customer) is created |
| New License | a license is created from a template that has a price |
| Payment Transaction Processed | a shop transaction is created or changes its status |
| Warning Level Changed | the warning level of a licensee changes, for example when licenses run out |

Turning a Zap on registers a [notification](https://netlicensing.io/wiki/notifications) in your NetLicensing account, and turning it off removes it. The API Key needs `ROLE_APIKEY_ADMIN`, and your plan limits the number of notifications.

Each event costs one API call: the entity is read from NetLicensing rather than taken from the message. **Warning Level Changed** also returns the modules the message names, each with the level the licensee has for it now.

Limits of NetLicensing's events:

- No call arrived for licensees created through its API, including those of **Create Licensee**. **New Licensee** does not start for them.
- For a license whose template has no price, the message does not name the license, and **New License** reports an error. A price of 0 is enough.
- There is no event for new products.

Zaps made with earlier versions that use **New Product** or **New Licensee (Polling)** keep running. Both are no longer offered for new Zaps.

## Searches and Actions

| Object | Searches | Actions |
|---|---|---|
| Product | Find Product, Find Products, Find Promo Code Discount | Create, Update, Delete |
| Product Module | Find Product Module, Find Product Modules, Find Pricing Table | Create, Update, Delete |
| License Template | Find License Template, Find License Templates | Create, Update, Delete |
| Licensee | Find Licensee, Find Licensees | Create, Update, Delete, Activate, Deactivate, Validate Licensee, Transfer Licenses |
| License | Find License, Find Licenses | Create, Update, Delete, Activate, Deactivate |
| Bundle | Find Bundle, Find Bundles | Create, Update, Delete, Obtain Bundle |
| Token | Find Token, Find Tokens | Create, Delete |
| Transaction | Find Transaction, Find Transactions | Create, Update, Send Order Confirmation |
| Notification | Find Notification, Find Notifications | Create, Update, Delete |
| Payment Method | Find Payment Method, Find Payment Methods | Update |
| Report | Find Report Data | |
| Reference lists | Find Countries, Find Currencies, Find License Types, Find Licensing Models | |

**Find Product** and **Find Licensee** can also create what they do not find (**Find or Create**).

These cover the operations of the [REST API](https://netlicensing.io/wiki/restful-api), with its fields. The deprecated `licenseeSecret` of a validation is left out.

### Lists

A search that returns several entries gives Zapier one record: `count`, and `results` with a line per entry. It returns up to **Limit** entries (100 by default, at most 1,000), one API call per 100. A search that finds nothing returns nothing, also under a number that does not exist.

If you fill **Licensee Number**, **Product Number** or another field that narrows a search from an earlier step, and that step gives nothing, the search stops with an error instead of returning everything.

**Custom Filters** keep the entries whose property has exactly that value, as a step returns it: for example `name`, `active`, or `price` as `10`. NetLicensing ignores many such filters, so the app compares the entries itself: a search may read your whole list, and stops with an error above 10,000 entries.

### Licensees and licenses

A search by email reads your whole licensee list, one API call per 100, and compares the `email` and `eMail` properties. If you know the number, use it. Set **Product Number** if you sell several products: otherwise a licensee of any product can match. With more than 10,000 licensees the search by email stops with an error.

Which license fields NetLicensing requires depends on the [license template](https://netlicensing.io/wiki/licensing-models). A license gets its price and currency from the template; the **Price** and **Currency** fields of earlier versions are not used.

To make **Create License** safe to repeat, set **Number** to an ID from your source, such as a payment ID: a second run fails instead of creating another license.

**Transfer Licenses** moves the licenses of a licensee that is marked for transfer. NetLicensing then deletes that source licensee.

### Validation

**Validate Licensee** returns each product module with its result. **Module Parameters** takes what some licensing models need: a session for Floating, a node secret for Node-Locked, a quantity for Pay-per-Use.

**Any Module Valid** and **All Modules Valid** count a Multi-Feature module only if at least one of its features is licensed, although NetLicensing calls such a module valid without any.

A validation can change data: depending on the licensing model it starts a trial, takes a floating session or uses up quota. **Dry Run** turns this off. It does not stop NetLicensing from creating an unknown licensee, with its automatic licenses, if you set **Product Number** and the product allows it: leave that empty to save nothing.

### Before you use these

- A Yes or No field also takes `true`, `false`, `yes`, `no`, `1` or `0` from a previous step. Any other value stops the action, because NetLicensing would store it as No.
- **Delete** cannot be undone. **Force Cascade** also deletes everything that depends on the entry.
- Transactions cannot be deleted.
- The number of an API Key token is the key itself. **Create Token** and **Find Token** return it, and Zapier keeps it in the Zap history. **Find Tokens** shows only its last four characters, and the list of **Delete Token** leaves such tokens out: to delete one, enter its number.
- A payment method returns its number, whether it is active and the PayPal subject. Its other properties, among them the keys of your payment provider, are left out.
- NetLicensing needs a `skudef` custom property on a product module with the Pricing Table model.
- **Update** changes only the fields you fill in. To clear a custom property, give it an empty value.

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

## Run It Locally

You can run any step on your computer, without uploading anything to Zapier. Use a test account.

```sh
npm ci
echo 'authData_apiKey=YOUR_TEST_API_KEY' >> .env
npm run invoke -- auth test
npm run invoke -- search find_products
npm run invoke -- create create_licensee -i '{"productNumber": "P-EXAMPLE", "name": "Ann"}'
```

`invoke` runs the step's code against the real NetLicensing account of that key, so an action changes data. The Zap editor itself runs only versions uploaded to Zapier.

## Contributing

See [CONTRIBUTING](CONTRIBUTING.md).

## Bugs and Feedback

For bugs, questions and discussions please use the [GitHub Issues](https://github.com/Labs64/NetLicensing-Zapier/issues).

## License

[Apache License 2.0](LICENSE)
