// The sample record and output fields every licensee operation shares.
const sample = {
    id: 'C-EXAMPLE', number: 'C-EXAMPLE', name: 'Example customer', active: true, productNumber: 'P-EXAMPLE',
    email: 'info@example.com', fullName: 'Jane Example', companyName: 'Example Ltd',
    address1: '1 Example Street', zip: '12345', country: 'DE', consentTimestamp: '2026-01-01T00:00:00.000Z',
};

const outputFields = [
    { key: 'id', label: 'ID', type: 'string' },
    { key: 'number', label: 'Number' },
    { key: 'name', label: 'Name' },
    { key: 'active', label: 'Active', type: 'boolean' },
    { key: 'productNumber', label: 'Product Number' },
    { key: 'email', label: 'Email' },
    { key: 'fullName', label: 'Full Name' },
    { key: 'companyName', label: 'Company Name' },
    { key: 'address1', label: 'Address' },
    { key: 'zip', label: 'ZIP' },
    { key: 'country', label: 'Country' },
    { key: 'consentTimestamp', label: 'Consent Timestamp', type: 'datetime' },
];

module.exports = { sample, outputFields };
