const { call, listAll } = require('../lib/netlicensing');
const { sample, outputFields } = require('../lib/product');

const perform = (z, bundle) => call(z, bundle, ({ ProductService }, context) => listAll(ProductService, context, outputFields));

module.exports = {
    key: 'new_product',
    noun: 'Product',
    display: { label: 'New Product', description: 'Triggers when a new product is created.' },
    operation: { perform, sample, outputFields },
};
