const {
    call, toRecord, assertSafeNumber, assertYesOrNo,
} = require('../lib/netlicensing');
const { sample, outputFields } = require('../lib/license');

const perform = (z, bundle) => call(z, bundle, async ({ License, LicenseService }, context) => {
    const { number, active } = bundle.inputData;
    assertSafeNumber(number);
    assertYesOrNo(active, 'Active');
    const change = License({ active });
    return toRecord(await LicenseService.update(context, number, null, change), outputFields);
});

module.exports = {
    key: 'set_license_active',
    noun: 'License',
    display: { label: 'Activate or Deactivate License', description: 'Turns a license on or off.' },
    operation: {
        inputFields: [
            {
                key: 'number', label: 'License Number', type: 'string', required: true, dynamic: 'license.number.label',
            },
            {
                key: 'active', label: 'Active', type: 'boolean', required: true, helpText: 'No deactivates the license.',
            },
        ],
        perform,
        sample,
        outputFields,
    },
};
