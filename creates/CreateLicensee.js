const licensee = require('../lib/licensee');
const { call, pick, customOf, recordsOf } = require('../lib/netlicensing');
const { customProperties } = require('../lib/steps');

const inputFields = [
    {
        key: 'productNumber', label: 'Product Number', type: 'string', required: true, dynamic: 'new_product.number.label',
    },
    ...licensee.fields,
    customProperties,
];

const perform = (z, bundle) => call(z, bundle, async (api) => {
    const input = pick(bundle.inputData, inputFields);
    const body = { ...customOf(bundle.inputData), ...input, ...(input.email ? { email: input.email.trim() } : {}) };
    return recordsOf(licensee, await api.send('post', licensee.path, body))[0];
});

module.exports = {
    key: 'create_licensee',
    noun: 'Licensee',
    display: { label: 'Create Licensee', description: 'Creates a new licensee (your customer) for a product.' },
    operation: {
        inputFieldGroups: licensee.groups,
        inputFields,
        perform,
        sample: licensee.sample,
        outputFields: licensee.outputFields,
    },
};
