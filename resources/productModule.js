const productModule = require('../lib/productModule');
const utility = require('../lib/utility');
const steps = require('../lib/steps');
const { InputError, assertSafeNumber, call, listPage, withLabel } = require('../lib/netlicensing');

const findPricingTable = steps.step(
    'find_pricing_table',
    'Pricing Table',
    'Find Pricing Table',
    'Finds the HTML pricing table of a product module with the Pricing Table model.',
    steps.operation(productModule, [steps.numberField(productModule)], undefined, { id: 'M-EXAMPLE', productModuleNumber: 'M-EXAMPLE', html: '<table></table>' }, [
        steps.idField, { key: 'productModuleNumber', label: 'Module Number' }, { key: 'html', label: 'HTML' },
    ]),
    async (api, { number }) => {
        assertSafeNumber(number, 'Product Module Number');
        try {
            const html = await api.html('licensingmodel/PricingTable/render', { productModuleNumber: number });
            return [{ id: number, productModuleNumber: number, html }];
        } catch (error) {
            // The body of this answer is not JSON, so say what it usually means.
            if (![400, 404].includes(error.response?.status)) throw error;
            throw new InputError('No pricing table: the product module must exist and use the PricingTable model.', 'NoPricingTable');
        }
    },
);

// Fills the Licensing Model dropdown.
const licensingModels = {
    key: 'licensing_model_list',
    noun: 'Licensing Model',
    display: { label: 'New Licensing Model (List)', description: 'Triggers when a new licensing model is listed.', hidden: true },
    operation: {
        perform: (z, bundle) => call(z, bundle, async (api) => (
            withLabel((await listPage(api, utility.licensingModels)).records)
        )),
        sample: { ...utility.licensingModels.sample, label: 'Subscription' },
        outputFields: [...utility.licensingModels.outputFields, { key: 'label', label: 'Label' }],
    },
};

module.exports = {
    triggers: [steps.dropdown(productModule), licensingModels],
    searches: [
        steps.find(productModule),
        steps.findMany(productModule, { scope: [{ key: 'productNumber', label: 'Product Number', type: 'string', dynamic: 'new_product.number.label' }] }),
        findPricingTable,
    ],
    creates: [steps.create(productModule), steps.update(productModule), steps.remove(productModule)],
};
