// The sample record and output fields every license operation shares.
const sample = {
    id: 'L-EXAMPLE', number: 'L-EXAMPLE', name: 'Example license', active: true, licenseeNumber: 'C-EXAMPLE', licenseTemplateNumber: 'E-EXAMPLE',
    productModuleNumber: 'M-EXAMPLE', price: 10, currency: 'EUR', hidden: false, startDate: '2026-01-01T00:00:00.000Z', timeVolume: 30, timeVolumePeriod: 'DAY',
};

const outputFields = [
    { key: 'id', label: 'ID', type: 'string' },
    { key: 'number', label: 'Number' },
    { key: 'name', label: 'Name' },
    { key: 'active', label: 'Active', type: 'boolean' },
    { key: 'licenseeNumber', label: 'Licensee Number' },
    { key: 'licenseTemplateNumber', label: 'License Template Number' },
    { key: 'productModuleNumber', label: 'Module Number' },
    { key: 'price', label: 'Price', type: 'number' },
    { key: 'currency', label: 'Currency' },
    { key: 'hidden', label: 'Hidden', type: 'boolean' },
    { key: 'startDate', label: 'Start Date', type: 'datetime' },
    { key: 'timeVolume', label: 'Time Volume', type: 'integer' },
    { key: 'timeVolumePeriod', label: 'Time Volume Period' },
    { key: 'parentFeature', label: 'Parent Feature' },
    { key: 'quantity', label: 'Quantity', type: 'integer' },
    { key: 'usedQuantity', label: 'Used Quantity', type: 'integer' },
    { key: 'maxSessions', label: 'Max Sessions', type: 'integer' },
    { key: 'gracePeriod', label: 'Grace Period', type: 'boolean' },
];

module.exports = { sample, outputFields };
