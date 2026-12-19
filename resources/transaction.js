const transaction = require('../lib/transaction');
const steps = require('../lib/steps');
const { assertSafeNumber } = require('../lib/netlicensing');

const scope = [
    {
        key: 'licenseeNumber', label: 'Licensee Number', type: 'string', dynamic: 'new_licensee.number.label',
    },
    {
        key: 'shopOnly', label: 'Shop Only', type: 'boolean', helpText: 'Only transactions made in the NetLicensing Shop.',
    },
];

const sendOrderConfirmation = steps.step(
    'send_order_confirmation',
    'Transaction',
    'Send Order Confirmation',
    'Sends the order confirmation e-mail of a transaction.',
    steps.operation(transaction, [steps.numberField(transaction)], undefined, { id: 'R-EXAMPLE', number: 'R-EXAMPLE', success: true }, [
        steps.idField, { key: 'number', label: 'Number' }, { key: 'success', label: 'Success', type: 'boolean' },
    ]),
    async (api, { number }) => {
        assertSafeNumber(number, 'Transaction Number');
        await api.send('get', `transaction/${number}/sendorderconfirmation`);
        return { id: number, number, success: true };
    },
);

module.exports = {
    triggers: [steps.dropdown(transaction)],
    // Transactions are always sorted newest first.
    searches: [steps.find(transaction), steps.findMany(transaction, { scope, sortable: false })],
    creates: [steps.create(transaction), steps.update(transaction), sendOrderConfirmation],
};
