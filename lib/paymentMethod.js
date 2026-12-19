// What every payment method step shares.
const sample = { id: 'PAYPAL', number: 'PAYPAL', active: true };

const outputFields = [
    { key: 'id', label: 'ID', type: 'string' },
    { key: 'number', label: 'Number' },
    { key: 'active', label: 'Active', type: 'boolean' },
    { key: 'paypalSubject', label: 'PayPal Subject' },
];

const fields = [
    { key: 'active', label: 'Active', type: 'boolean' },
    {
        key: 'paypalSubject', label: 'PayPal Subject', type: 'string', helpText: 'PayPal only: the account that receives payments.',
    },
];

// NetLicensing sends the secrets of the payment provider with a payment method,
// such as `stripe.accessToken`, so only the declared fields are returned.
const mask = (record) => Object.fromEntries(outputFields.map(({ key }) => [key, record[key]]));

module.exports = {
    key: 'payment_method',
    pluralKey: 'payment_methods',
    noun: 'Payment Method',
    plural: 'Payment Methods',
    path: 'paymentmethod',
    type: 'PaymentMethod',
    dropdown: 'payment_method_list',
    sample,
    outputFields,
    fields,
    mask,
    rename: { paypalSubject: 'paypal.subject' },
    // NetLicensing sets the numbers of the payment methods.
    fixedNumber: true,
    singlePage: true,
    isMissing: ({ id, value }) => id === 'MalformedRequestException' && /payment method is not supported/.test(value),
};
