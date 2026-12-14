const { call, findByNumber } = require('../lib/netlicensing');
const { sample, outputFields } = require('../lib/product');

const perform = (z, bundle) => call(z, bundle, ({ ProductService }, context) => (
    findByNumber(ProductService, context, outputFields, bundle.inputData.number, 'Product Number')
));

module.exports = {
    key: 'find_product',
    noun: 'Product',
    display: { label: 'Find Product', description: 'Finds a product by its number.' },
    operation: {
        inputFields: [{
            key: 'number', label: 'Product Number', type: 'string',
        }],
        perform,
        sample,
        outputFields,
    },
};
