// Hidden: fills the License Template Number dropdown.
const { call, listAll } = require('../lib/netlicensing');

const perform = (z, bundle) => call(z, bundle, ({ LicenseTemplateService }, context) => (
    listAll(LicenseTemplateService, context)
));

module.exports = {
    key: 'license_template',
    noun: 'License Template',
    display: { label: 'New License Template', description: 'Triggers when a new license template is created.', hidden: true },
    operation: {
        perform,
        sample: { id: 'E-EXAMPLE', number: 'E-EXAMPLE', name: 'Example template' },
        outputFields: [
            { key: 'id', label: 'ID', type: 'string' },
            { key: 'number', label: 'Number' },
            { key: 'name', label: 'Name' },
        ],
    },
};
