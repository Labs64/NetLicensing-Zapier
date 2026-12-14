const { call, listAll, withLabel } = require('../lib/netlicensing');
const { sample, outputFields } = require('../lib/licensee');

const perform = (z, bundle) => call(z, bundle, async ({ LicenseeService }, context) => (
    withLabel(await listAll(LicenseeService, context, outputFields))
));

module.exports = {
    key: 'new_licensee',
    noun: 'Licensee',
    // Replaced in the editor by the webhook trigger licensee_created. It stays for
    // Zaps that use it and fills the Licensee Number dropdown.
    display: { label: 'New Licensee (Polling)', description: 'Triggers when a new licensee is created.', hidden: true },
    operation: {
        perform,
        sample: { ...sample, label: `${sample.name} (${sample.number})` },
        outputFields: [...outputFields, { key: 'label', label: 'Name and Number' }],
    },
};
