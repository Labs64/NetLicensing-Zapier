const { version: platformVersion } = require('zapier-platform-core');
const { version } = require('./package.json');

const authentication = require('./authentication');
const newProduct = require('./triggers/NewProduct');
const newLicensee = require('./triggers/NewLicensee');
const licenseeCreated = require('./triggers/LicenseeCreated');
const licenseCreated = require('./triggers/LicenseCreated');
const licenseTemplate = require('./triggers/LicenseTemplate');
const license = require('./triggers/License');
const transactionProcessed = require('./triggers/TransactionProcessed');
const warningLevelChanged = require('./triggers/WarningLevelChanged');
const findProduct = require('./searches/FindProduct');
const findLicensee = require('./searches/FindLicensee');
const createProduct = require('./creates/CreateProduct');
const createLicensee = require('./creates/CreateLicensee');
const createLicense = require('./creates/CreateLicense');

const validateLicensee = require('./creates/ValidateLicensee');
const setLicenseeActive = require('./creates/SetLicenseeActive');
const setLicenseActive = require('./creates/SetLicenseActive');

// The other steps of each NetLicensing service.
const resources = [
    require('./resources/product'),
    require('./resources/productModule'),
    require('./resources/licenseTemplate'),
    require('./resources/licensee'),
    require('./resources/license'),
    require('./resources/bundle'),
    require('./resources/token'),
    require('./resources/transaction'),
    require('./resources/notification'),
    require('./resources/paymentMethod'),
    require('./resources/report'),
    require('./resources/utility'),
];
const stepsOf = (kind) => resources.flatMap((resource) => resource[kind]);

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
    flags: {
        cleanInputData: false,
        // Zapier logs every response, and does not see the keys NetLicensing
        // sends in them: payment provider keys and API Keys. So no HTTP log.
        skipHttpPatch: true,
    },
    authentication,
    triggers: byKey(
        newProduct,
        newLicensee,
        licenseeCreated,
        licenseCreated,
        licenseTemplate,
        license,
        transactionProcessed,
        warningLevelChanged,
        ...stepsOf('triggers'),
    ),
    searches: byKey(findProduct, findLicensee, ...stepsOf('searches')),
    creates: byKey(
        createProduct,
        createLicensee,
        createLicense,
        validateLicensee,
        setLicenseeActive,
        setLicenseActive,
        ...stepsOf('creates'),
    ),
    searchOrCreates: byKey(
        findOrCreate(findProduct, createProduct),
        findOrCreate(findLicensee, createLicensee),
    ),
};
