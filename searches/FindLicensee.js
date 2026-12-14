const { call, findByNumber, listAll } = require('../lib/netlicensing');
const { sample, outputFields } = require('../lib/licensee');

const perform = (z, bundle) => call(z, bundle, async ({ LicenseeService }, context) => {
    const { number, productNumber } = bundle.inputData;
    const ofProduct = (licensees) => licensees.filter((licensee) => !productNumber || licensee.productNumber === productNumber);
    const email = bundle.inputData.email?.trim().toLowerCase();
    if (number) return ofProduct(await findByNumber(LicenseeService, context, outputFields, number, 'Licensee Number'));
    if (!email) throw new z.errors.Error('Enter a Licensee Number or an Email.', 'MissingInput', 400);
    // The API ignores a filter by email, so read the list and compare here.
    const licensees = await listAll(LicenseeService, context, outputFields, 'Search by Licensee Number instead.');
    return ofProduct(licensees.filter((licensee) => licensee.email?.trim().toLowerCase() === email));
});

module.exports = {
    key: 'find_licensee',
    noun: 'Licensee',
    display: { label: 'Find Licensee', description: 'Finds a licensee by its number or email.' },
    operation: {
        inputFields: [
            {
                key: 'number', label: 'Licensee Number', type: 'string', helpText: 'With "Find or Create", put the same value in the Number of the licensee to create, or every run creates another one.',
            },
            {
                key: 'email', label: 'Email', type: 'string', helpText: 'Used if Licensee Number is empty. Reads your whole licensee list, one API call per 100.',
            },
            {
                key: 'productNumber', label: 'Product Number', type: 'string', dynamic: 'new_product.number.label', helpText: 'Finds only licensees of this product. If empty, a licensee of any product can match. Licensee numbers are unique across products: with "Find or Create", a number used by another product is not found, and creating it again fails.',
            },
        ],
        perform,
        sample,
        outputFields,
    },
};
