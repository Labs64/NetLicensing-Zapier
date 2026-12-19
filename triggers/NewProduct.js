// Hidden: fills the Product Number dropdown. It reads every page, because Zaps
// made with earlier versions still poll it.
const product = require('../lib/product');
const { call, listAll, withLabel } = require('../lib/netlicensing');

const perform = (z, bundle) => call(z, bundle, async (api) => withLabel(await listAll(api, product)));

module.exports = {
    key: 'new_product',
    noun: 'Product',
    display: { label: 'New Product', description: 'Triggers when a new product is created.', hidden: true },
    operation: {
        perform,
        sample: { ...product.sample, label: `${product.sample.name} (${product.sample.number})` },
        outputFields: [...product.outputFields, { key: 'label', label: 'Name and Number' }],
    },
};
