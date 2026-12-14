const { call, listAll } = require('../lib/netlicensing');
const { sample, outputFields } = require('../lib/licensee');

const perform = (z, bundle) => call(z, bundle, ({ LicenseeService }, context) => listAll(LicenseeService, context));

module.exports = {
    key: 'new_licensee',
    noun: 'Licensee',
    display: { label: 'New Licensee', description: 'Triggers when a new licensee is created.' },
    operation: { perform, sample, outputFields },
};
