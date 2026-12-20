const {
    InputError, call, assertSafeNumber, pick, customOf, rawItems, moduleOf,
} = require('../lib/netlicensing');
const { customProperties } = require('../lib/steps');

const fields = [
    {
        key: 'productNumber', label: 'Product Number', type: 'string', dynamic: 'new_product.number.label', helpText: 'Lets NetLicensing create an unknown licensee for this product, if the product allows it, also in a Dry Run.',
    },
    {
        key: 'dryRun', label: 'Dry Run', type: 'boolean', helpText: 'Checks without starting trials or using sessions or quota. An unknown licensee is still created if Product Number allows it: leave that empty to save nothing.',
    },
    {
        key: 'licenseeName', label: 'Licensee Name', type: 'string', helpText: 'Name of a licensee that this call creates.',
    },
    {
        key: 'forOfflineUse', label: 'For Offline Use', type: 'boolean', helpText: 'Asks for a result for offline use. NetLicensing signs only XML answers, so this one has no signature to verify.',
    },
];

// What some licensing models need, for one product module each.
const moduleFields = [
    { key: 'productModuleNumber', label: 'Module Number', type: 'string' },
    {
        key: 'sessionId', label: 'Session ID', type: 'string', helpText: 'Floating: the session to check out or in.',
    },
    {
        key: 'action', label: 'Action', type: 'string', choices: { checkOut: 'Check Out', checkIn: 'Check In' },
    },
    { key: 'maxCheckoutValidity', label: 'Max Checkout Validity', type: 'integer' },
    {
        key: 'nodeSecret', label: 'Node Secret', type: 'string', helpText: 'Node-Locked: what identifies the machine.',
    },
    {
        key: 'usedQuantity', label: 'Used Quantity', type: 'integer', helpText: 'Pay-per-Use: how much to record as used.',
    },
    {
        key: 'reserveQuantity', label: 'Reserve Quantity', type: 'integer', helpText: 'Pay-per-Use: how much to reserve. Do not fill in both quantities.',
    },
];

const moduleParameters = {
    key: 'moduleParameters',
    label: 'Module Parameters',
    children: moduleFields,
};

// The API numbers the modules: productModuleNumber0, sessionId0, ...
const moduleParams = (rows = []) => Object.fromEntries(
    rows.map((row) => pick(row, moduleFields))
        .filter((row) => Object.keys(row).length > 0)
        .flatMap((row, index) => {
            if (!row.productModuleNumber) throw new InputError('Enter a Module Number for each row of Module Parameters.');
            // Blank values are gone by now, and 0 is a quantity.
            if ('usedQuantity' in row && 'reserveQuantity' in row) {
                throw new InputError(`Module "${row.productModuleNumber}": fill in Used Quantity or Reserve Quantity, not both.`);
            }
            return Object.entries(row).map(([key, value]) => [`${key}${index}`, value]);
        }),
);

// NetLicensing calls a Multi-Feature module valid even when no feature of it
// is, so such a module counts only with a licensed feature.
const isLicensed = (module) => module.valid === true && (module.licensingModel !== 'MultiFeature'
    || Object.values(module).filter(Array.isArray).flat().some((feature) => feature.valid === true));

const perform = (z, bundle) => call(z, bundle, async (api) => {
    const { number } = bundle.inputData;
    assertSafeNumber(number);
    const sent = pick(bundle.inputData, fields);
    // NetLicensing takes a flag that is not "true" as no, so leave a no out.
    for (const flag of ['dryRun', 'forOfflineUse']) if (sent[flag] === 'false') delete sent[flag];

    const body = await api.send('post', `licensee/${number}/validate`, {
        ...customOf(bundle.inputData), ...sent, ...moduleParams(bundle.inputData.moduleParameters),
    });
    const modules = rawItems(body, 'ProductModuleValidation').map(moduleOf);
    return {
        id: number,
        licenseeNumber: number,
        anyValid: modules.some(isLicensed),
        allValid: modules.length > 0 && modules.every(isLicensed),
        ttl: body.ttl ? new Date(body.ttl).toISOString() : undefined,
        modules,
    };
});

module.exports = {
    key: 'validate_licensee',
    noun: 'Licensee',
    display: { label: 'Validate Licensee', description: 'Checks which product modules a licensee may use. Can start a trial or use quota: turn on Dry Run to test.' },
    operation: {
        inputFields: [
            {
                key: 'number', label: 'Licensee Number', type: 'string', required: true, dynamic: 'new_licensee.number.label',
            },
            ...fields,
            moduleParameters,
            { ...customProperties, helpText: 'NetLicensing stores these as properties of the licensee.' },
        ],
        perform,
        sample: {
            id: 'C-EXAMPLE', licenseeNumber: 'C-EXAMPLE', anyValid: true, allValid: true, modules: [{ productModuleNumber: 'M-EXAMPLE', valid: true }],
        },
        outputFields: [
            { key: 'id', label: 'ID', type: 'string' },
            { key: 'licenseeNumber', label: 'Licensee Number' },
            { key: 'anyValid', label: 'Any Module Valid', type: 'boolean' },
            { key: 'allValid', label: 'All Modules Valid', type: 'boolean' },
            { key: 'ttl', label: 'Result Valid Until', type: 'datetime' },
            { key: 'modules[]productModuleNumber', label: 'Module Number' },
            { key: 'modules[]productModuleName', label: 'Module Name' },
            { key: 'modules[]licensingModel', label: 'Licensing Model' },
            { key: 'modules[]valid', label: 'Module Valid', type: 'boolean' },
            { key: 'modules[]warningLevel', label: 'Warning Level' },
            { key: 'modules[]expires', label: 'Expires', type: 'datetime' },
        ],
    },
};
