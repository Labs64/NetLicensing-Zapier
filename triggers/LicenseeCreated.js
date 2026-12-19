const webhook = require('../lib/webhook');
const licensee = require('../lib/licensee');

module.exports = {
    key: 'licensee_created',
    noun: 'Licensee',
    display: {
        label: 'New Licensee',
        description: 'Triggers when a new licensee is created. NetLicensing sent no event for licensees created through its API.',
    },
    operation: {
        ...webhook({ event: 'LICENSEE_CREATED', resource: licensee }),
        sample: licensee.sample,
        outputFields: licensee.outputFields,
    },
};
