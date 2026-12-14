const { call, findByNumber } = require('../lib/netlicensing');
const { sample, outputFields } = require('../lib/licensee');

const perform = (z, bundle) => call(z, bundle, ({ LicenseeService }, context) => (
    findByNumber(LicenseeService, context, bundle.inputData.number)
));

module.exports = {
    key: 'find_licensee',
    noun: 'Licensee',
    display: { label: 'Find Licensee', description: 'Finds a licensee by its number.' },
    operation: {
        inputFields: [{
            key: 'number', label: 'Licensee Number', type: 'string',
        }],
        perform,
        sample,
        outputFields,
    },
};
