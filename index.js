const { version: platformVersion } = require('zapier-platform-core');
const { version } = require('./package.json');

const authentication = require('./authentication/Custom');
const newProduct = require('./triggers/NewProduct');
const newLicensee = require('./triggers/NewLicensee');
const findProduct = require('./searches/FindProduct');
const findLicensee = require('./searches/FindLicensee');
const createProduct = require('./creates/CreateProduct');
const createLicensee = require('./creates/CreateLicensee');
const createLicense = require('./creates/CreateLicense');
const searchOrCreateProduct = require('./search_or_creates/SearchOrCreateProduct');
const searchOrCreateLicensee = require('./search_or_creates/SearchOrCreateLicensee');

const byKey = (...items) => Object.fromEntries(items.map((item) => [item.key, item]));

module.exports = {
    version,
    platformVersion,
    // Pass input on as the user entered it; lib/netlicensing.js drops empty fields.
    flags: { cleanInputData: false },
    authentication,
    triggers: byKey(newProduct, newLicensee),
    searches: byKey(findProduct, findLicensee),
    creates: byKey(createProduct, createLicensee, createLicense),
    searchOrCreates: byKey(searchOrCreateProduct, searchOrCreateLicensee),
};
