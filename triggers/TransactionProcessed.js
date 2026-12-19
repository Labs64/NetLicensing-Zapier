const webhook = require('../lib/webhook');
const transaction = require('../lib/transaction');

module.exports = {
    key: 'transaction_processed',
    noun: 'Transaction',
    display: { label: 'Payment Transaction Processed', description: 'Triggers when a NetLicensing Shop transaction is created or changes its status.' },
    operation: {
        ...webhook({ event: 'PAYMENT_TRANSACTION_PROCESSED', resource: transaction }),
        sample: transaction.sample,
        outputFields: transaction.outputFields,
    },
};
