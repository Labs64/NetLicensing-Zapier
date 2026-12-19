const license = require('../lib/license');
const { call, pick, customOf, recordsOf } = require('../lib/netlicensing');
const { customProperties } = require('../lib/steps');

// Kept in the form for Zaps that fill them in. NetLicensing ignores both on a
// license and copies them from the license template, so they are not sent.
const fromTemplate = 'Not used: a license gets the price and currency of its license template.';
const priceFields = [
    {
        key: 'price', group: 'price', label: 'Price', type: 'number', helpText: fromTemplate,
    },
    {
        key: 'currency', label: 'Currency', type: 'string', choices: { EUR: 'Euro (EUR)', USD: 'US Dollar (USD)' }, group: 'price', helpText: fromTemplate,
    },
];

const sent = [
    {
        key: 'licenseeNumber', label: 'Licensee Number', type: 'string', required: true, dynamic: 'new_licensee.number.label',
    },
    {
        key: 'licenseTemplateNumber', label: 'License Template Number', type: 'string', required: true, dynamic: 'license_template.number.label',
    },
    ...license.fields,
];

const perform = (z, bundle) => call(z, bundle, async (api) => {
    // The field key is stored in users' Zaps; the API calls it `parentFeature`.
    const { parentfeature: parentFeature, ...chosen } = pick(bundle.inputData, sent);
    const body = { ...customOf(bundle.inputData), ...chosen, ...(parentFeature ? { parentFeature } : {}) };
    return recordsOf(license, await api.send('post', license.path, body))[0];
});

module.exports = {
    key: 'create_license',
    noun: 'License',
    display: { label: 'Create License', description: 'Creates a new license for a licensee from a license template.' },
    operation: {
        inputFieldGroups: [{ key: 'price', label: 'Price' }, ...license.groups],
        inputFields: [...sent, ...priceFields, customProperties],
        perform,
        sample: license.sample,
        outputFields: license.outputFields,
    },
};
