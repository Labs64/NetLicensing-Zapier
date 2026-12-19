// Hidden: fills the Product Number dropdown, a page at a time. Zaps made with
// earlier versions still poll it, and then it reads every page.
const product = require('../lib/product');
const {
    call, listAll, listPage, withLabel,
} = require('../lib/netlicensing');

const perform = (z, bundle) => call(z, bundle, async (api) => {
    const { isFillingDynamicDropdown, page } = bundle.meta || {};
    if (isFillingDynamicDropdown) return withLabel((await listPage(api, product, page)).records);
    // A poll has one page: the whole list.
    return page > 0 ? [] : withLabel(await listAll(api, product));
});

module.exports = {
    key: 'new_product',
    noun: 'Product',
    display: { label: 'New Product', description: 'Triggers when a new product is created.', hidden: true },
    operation: {
        canPaginate: true,
        perform,
        sample: { ...product.sample, label: `${product.sample.name} (${product.sample.number})` },
        outputFields: [...product.outputFields, { key: 'label', label: 'Name and Number' }],
    },
};
