const webhook = require('../lib/webhook');
const { sample, outputFields } = require('../lib/license');

module.exports = {
    key: 'license_created',
    noun: 'License',
    display: { label: 'New License', description: 'Triggers when a new license is created.' },
    operation: { ...webhook({ event: 'LICENSE_CREATED', type: 'License', outputFields }), sample, outputFields },
};
