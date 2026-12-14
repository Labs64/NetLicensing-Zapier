// Hidden: fills the License Number dropdown.
const { call, listPage, withLabel } = require('../lib/netlicensing');
const { sample, outputFields } = require('../lib/license');

const perform = (z, bundle) => call(z, bundle, async ({ LicenseService }, context) => (
    withLabel((await listPage(LicenseService, context, outputFields, bundle.meta?.page)).records)
));

module.exports = {
    key: 'license',
    noun: 'License',
    display: { label: 'New License (List)', description: 'Triggers when a new license is created.', hidden: true },
    operation: {
        canPaginate: true,
        perform,
        sample: { ...sample, label: `${sample.name} (${sample.number})` },
        outputFields: [...outputFields, { key: 'label', label: 'Name and Number' }],
    },
};
