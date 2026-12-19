const product = require('../lib/product');
const { call, pick, customOf, recordsOf } = require('../lib/netlicensing');
const { customProperties } = require('../lib/steps');

const inputFields = [...product.fields, customProperties];

const perform = (z, bundle) => call(z, bundle, async (api) => {
    const body = { ...customOf(bundle.inputData), ...pick(bundle.inputData, inputFields) };
    return recordsOf(product, await api.send('post', product.path, body))[0];
});

module.exports = {
    key: 'create_product',
    noun: 'Product',
    display: { label: 'Create Product', description: 'Creates a new product.' },
    operation: {
        inputFields, perform, sample: product.sample, outputFields: product.outputFields,
    },
};
