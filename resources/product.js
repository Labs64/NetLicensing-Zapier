const product = require('../lib/product');
const licenseTemplate = require('../lib/licenseTemplate');
const steps = require('../lib/steps');
const { assertSafeNumber, recordsOf, isNotFound } = require('../lib/netlicensing');

const findPromoDiscount = steps.step(
    'find_promo_discount',
    'Product',
    'Find Promo Code Discount',
    'Finds the discount a promo code gives on a product.',
    steps.operation(licenseTemplate, [
        steps.numberField(product),
        {
            key: 'promoCode', label: 'Promo Code', type: 'string', required: true,
        },
        {
            key: 'cartTotal', label: 'Cart Total', type: 'string', helpText: 'Such as 49.90. Some discounts apply only from a minimum total.',
        },
    ]),
    async (api, { number, promoCode, cartTotal }) => {
        assertSafeNumber(number, 'Product Number');
        assertSafeNumber(promoCode, 'Promo Code');
        try {
            const body = await api.send('post', `product/${number}/discount/${promoCode}/resolve`, cartTotal ? { cartTotal } : {});
            return recordsOf(licenseTemplate, body);
        } catch (error) {
            // No such product or code: a search that finds nothing.
            if (isNotFound(error)) return [];
            throw error;
        }
    },
);

module.exports = {
    triggers: [],
    searches: [steps.findMany(product), findPromoDiscount],
    creates: [steps.update(product), steps.remove(product)],
};
