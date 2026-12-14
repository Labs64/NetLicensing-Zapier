const webhook = require('../lib/webhook');
const { sample, outputFields } = require('../lib/license');

module.exports = {
    key: 'license_created',
    noun: 'License',
    display: { label: 'New License', description: 'Triggers when a new license is created from a template that has a price.' },
    operation: {
        ...webhook({
            event: 'LICENSE_CREATED',
            type: 'License',
            outputFields,
            missing: 'NetLicensing did not say which license was created. This happens when the license template has no price: give it one, 0 is enough.',
        }),
        sample,
        outputFields,
    },
};
