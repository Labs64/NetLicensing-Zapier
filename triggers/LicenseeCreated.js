const webhook = require('../lib/webhook');
const { sample, outputFields } = require('../lib/licensee');

module.exports = {
    key: 'licensee_created',
    noun: 'Licensee',
    display: {
        label: 'New Licensee',
        description: 'Triggers when a new licensee is created. If it does not run for licensees created through the API, use New Licensee (Polling).',
    },
    operation: { ...webhook({ event: 'LICENSEE_CREATED', type: 'Licensee', outputFields }), sample, outputFields },
};
