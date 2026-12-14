const { version: platformVersion } = require('zapier-platform-core');
const { version } = require('./package.json');

const authentication = require('./authentication');
const newProduct = require('./triggers/NewProduct');
const newLicensee = require('./triggers/NewLicensee');
const licenseeCreated = require('./triggers/LicenseeCreated');
const licenseCreated = require('./triggers/LicenseCreated');
const licenseTemplate = require('./triggers/LicenseTemplate');
const license = require('./triggers/License');
const findProduct = require('./searches/FindProduct');
const findLicensee = require('./searches/FindLicensee');
const createProduct = require('./creates/CreateProduct');
const createLicensee = require('./creates/CreateLicensee');
const createLicense = require('./creates/CreateLicense');

const validateLicensee = require('./creates/ValidateLicensee');
const setLicenseeActive = require('./creates/SetLicenseeActive');
const setLicenseActive = require('./creates/SetLicenseActive');

const byKey = (...items) => Object.fromEntries(items.map((item) => [item.key, item]));

// Zapier requires the key of a search-or-create to equal its search key.
const findOrCreate = (search, create) => ({
    key: search.key,
    display: {
        label: `Find or Create ${search.noun}`,
        description: `Finds a ${search.noun.toLowerCase()}, or creates it.`,
    },
    search: search.key,
    create: create.key,
});

module.exports = {
    version,
    platformVersion,
    // Off, as Zapier recommends: input is passed on as the user entered it, and
    // `pick` in lib/netlicensing.js is then the only thing that keeps blank
    // fields out of requests.
    flags: { cleanInputData: false },
    authentication,
    triggers: byKey(newProduct, newLicensee, licenseeCreated, licenseCreated, licenseTemplate, license),
    searches: byKey(findProduct, findLicensee),
    creates: byKey(
        createProduct,
        createLicensee,
        createLicense,
        validateLicensee,
        setLicenseeActive,
        setLicenseActive,
    ),
    searchOrCreates: byKey(
        findOrCreate(findProduct, createProduct),
        findOrCreate(findLicensee, createLicensee),
    ),
};
