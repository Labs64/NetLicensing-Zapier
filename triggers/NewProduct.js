const { call, listAll, withLabel } = require('../lib/netlicensing');
const { sample, outputFields } = require('../lib/product');

const perform = (z, bundle) => call(z, bundle, async ({ ProductService }, context) => (
    withLabel(await listAll(ProductService, context, outputFields))
));

module.exports = {
    key: 'new_product',
    noun: 'Product',
    display: { label: 'New Product', description: 'Triggers when a new product is created.' },
    operation: {
        perform,
        sample: { ...sample, label: `${sample.name} (${sample.number})` },
        outputFields: [...outputFields, { key: 'label', label: 'Name and Number' }],
    },
};
