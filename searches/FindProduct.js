const product = require('../lib/product');
const { call, findByNumber } = require('../lib/netlicensing');

const perform = (z, bundle) => call(z, bundle, (api) => (
    findByNumber(api, product, bundle.inputData.number, 'Product Number')
));

module.exports = {
    key: 'find_product',
    noun: 'Product',
    display: { label: 'Find Product', description: 'Finds a product by its number.' },
    operation: {
        inputFields: [{
            key: 'number',
            label: 'Product Number',
            type: 'string',
            // Not marked required: that would change the field of a released version (C006).
            helpText: 'Enter the number: the step stops with an error if it is empty.',
            dynamic: 'new_product.number.label',
        }],
        perform,
        sample: product.sample,
        outputFields: product.outputFields,
    },
};
