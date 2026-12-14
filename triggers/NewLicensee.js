const { call, listAll, withLabel } = require('../lib/netlicensing');
const { sample, outputFields } = require('../lib/licensee');

const perform = (z, bundle) => call(z, bundle, async ({ LicenseeService }, context) => (
    withLabel(await listAll(LicenseeService, context, outputFields))
));

module.exports = {
    key: 'new_licensee',
    noun: 'Licensee',
    // NetLicensing did not call licensee_created for licensees created through
    // its API, so this stays visible. It also fills the Licensee Number dropdown.
    display: { label: 'New Licensee (Polling)', description: 'Triggers when a new licensee is created, by checking on a schedule.' },
    operation: {
        perform,
        sample: { ...sample, label: `${sample.name} (${sample.number})` },
        outputFields: [...outputFields, { key: 'label', label: 'Name and Number' }],
    },
};
