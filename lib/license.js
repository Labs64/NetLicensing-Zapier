// The sample record and output fields every license operation shares.
const sample = {
    id: 'L-EXAMPLE', number: 'L-EXAMPLE', name: 'Example license', active: true, licenseeNumber: 'C-EXAMPLE', licenseTemplateNumber: 'E-EXAMPLE',
};

const outputFields = [
    { key: 'id', label: 'ID', type: 'string' },
    { key: 'number', label: 'Number' },
    { key: 'name', label: 'Name' },
    { key: 'active', label: 'Active', type: 'boolean' },
    { key: 'licenseeNumber', label: 'Licensee Number' },
    { key: 'licenseTemplateNumber', label: 'License Template Number' },
];

module.exports = { sample, outputFields };
