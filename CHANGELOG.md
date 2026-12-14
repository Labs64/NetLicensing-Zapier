## 0.9.0

* (New) Early Access version of NetLicensing / Zapier integration

## 0.9.1

* API Key authentication added

## 0.9.2

* Update app's Core dependency to 9.0.0

## 0.10.0

* (New) Create License action
* (Security) A number entered in a search can no longer reach another endpoint of the API
* (Update) Zapier platform core 19.4.0, netlicensing-client 2.0.7, Node.js 22
* (Fix) "New Product" and "New Licensee" read every page of results
* (Fix) "Find Product" and "Find Licensee" return nothing, not an error, for an unknown number, so "Find or Create" works
* (Fix) Connecting works with API Keys that may not call the utility endpoints
* (Fix) Errors show the message of NetLicensing; rate limits are retried
* (Update) "Product Number" and "Licensee Number" offer a list to pick from

