const { call, findByNumber, listAll } = require('../lib/netlicensing');
const { sample, outputFields } = require('../lib/licensee');

const perform = (z, bundle) => call(z, bundle, async ({ LicenseeService }, context) => {
    const { number } = bundle.inputData;
    const email = bundle.inputData.email?.trim().toLowerCase();
    if (number) return findByNumber(LicenseeService, context, outputFields, number);
    if (!email) throw new z.errors.Error('Enter a Licensee Number or an Email.', 'MissingInput', 400);
    // The API ignores a filter by email, so read the list and compare here.
    const licensees = await listAll(LicenseeService, context, outputFields, 'Search by Licensee Number instead.');
    return licensees.filter((licensee) => licensee.email?.toLowerCase() === email);
});

module.exports = {
    key: 'find_licensee',
    noun: 'Licensee',
    display: { label: 'Find Licensee', description: 'Finds a licensee by its number or email.' },
    operation: {
        inputFields: [
            { key: 'number', label: 'Licensee Number', type: 'string' },
            {
                key: 'email', label: 'Email', type: 'string', helpText: 'Used if Licensee Number is empty. Reads your whole licensee list, one API call per 100.',
            },
        ],
        perform,
        sample,
        outputFields,
    },
};
