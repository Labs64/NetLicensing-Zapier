const {
    call, findByNumber, listAll, assertNotEmptied,
} = require('../lib/netlicensing');
const licensee = require('../lib/licensee');

const { sample, outputFields } = licensee;

const perform = (z, bundle) => call(z, bundle, async (api) => {
    const { number, productNumber } = bundle.inputData;
    const ofProduct = (licensees) => licensees.filter((found) => !productNumber || found.productNumber === productNumber);
    const email = bundle.inputData.email?.trim().toLowerCase();
    assertNotEmptied(bundle, [{ key: 'productNumber', label: 'Product Number' }]);
    if (number) return ofProduct(await findByNumber(api, licensee, number, 'Licensee Number'));
    if (!email) throw new z.errors.Error('Enter a Licensee Number or an Email.', 'MissingInput', 400);
    // The API ignores a filter by email, so read the list and compare here.
    const licensees = await listAll(api, licensee, 'Search by Licensee Number instead.');
    // Some licensees hold the address as "eMail".
    const addresses = (found) => [found.email, found.eMail].map((value) => String(value ?? '').trim().toLowerCase());
    return ofProduct(licensees.filter((found) => addresses(found).includes(email)));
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
