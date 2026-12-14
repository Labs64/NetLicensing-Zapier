const { version: platformVersion } = require('zapier-platform-core');
const { version } = require('./package.json');

const authentication = require('./authentication');
const newProduct = require('./triggers/NewProduct');
const newLicensee = require('./triggers/NewLicensee');
const findProduct = require('./searches/FindProduct');
const findLicensee = require('./searches/FindLicensee');
const createProduct = require('./creates/CreateProduct');
const createLicensee = require('./creates/CreateLicensee');
const createLicense = require('./creates/CreateLicense');

const byKey = (...items) => Object.fromEntries(items.map((item) => [item.key, item]));

// Zapier requires the key of a search-or-create to equal its search key.
const findOrCreate = (search, create) => ({
    key: search.key,
    display: {
        label: `Find or Create ${search.noun}`,
        description: `Finds a ${search.noun.toLowerCase()} by its number, or creates it.`,
    },
    search: search.key,
    create: create.key,
});

module.exports = {
    version,
    platformVersion,
    // Pass input on as the user entered it; lib/netlicensing.js drops empty fields.
    flags: { cleanInputData: false },
    authentication,
    triggers: byKey(newProduct, newLicensee),
    searches: byKey(findProduct, findLicensee),
    creates: byKey(createProduct, createLicensee, createLicense),
    searchOrCreates: byKey(
        findOrCreate(findProduct, createProduct),
        findOrCreate(findLicensee, createLicensee),
    ),
};
