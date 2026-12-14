// Hidden: fills the License Template Number dropdown.
const { call, listPage } = require('../lib/netlicensing');

const outputFields = [
    { key: 'id', label: 'ID', type: 'string' },
    { key: 'number', label: 'Number' },
    { key: 'name', label: 'Name' },
];

const perform = (z, bundle) => call(z, bundle, async ({ LicenseTemplateService }, context) => (
    (await listPage(LicenseTemplateService, context, outputFields, bundle.meta?.page)).records
));

module.exports = {
    key: 'license_template',
    noun: 'License Template',
    display: { label: 'New License Template', description: 'Triggers when a new license template is created.', hidden: true },
    operation: {
        canPaginate: true,
        perform,
        sample: { id: 'E-EXAMPLE', number: 'E-EXAMPLE', name: 'Example template' },
        outputFields,
    },
};
