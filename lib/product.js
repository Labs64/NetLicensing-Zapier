// The sample record and output fields every product operation shares.
const sample = {
    id: 'P-EXAMPLE', number: 'P-EXAMPLE', name: 'Example product', active: true, version: '1.0', licenseeAutoCreate: false, description: 'Example description', licensingInfo: 'Example licensing info',
};

const outputFields = [
    { key: 'id', label: 'ID', type: 'string' },
    { key: 'number', label: 'Number' },
    { key: 'name', label: 'Name' },
    { key: 'active', label: 'Active', type: 'boolean' },
    { key: 'version', label: 'Version' },
    { key: 'licenseeAutoCreate', label: 'Licensee Auto-Create', type: 'boolean' },
    { key: 'description', label: 'Description' },
    { key: 'licensingInfo', label: 'Licensing Info' },
];

module.exports = { sample, outputFields };
