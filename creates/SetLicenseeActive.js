const {
    call, toRecord, assertSafeNumber, assertYesOrNo,
} = require('../lib/netlicensing');
const { sample, outputFields } = require('../lib/licensee');

const perform = (z, bundle) => call(z, bundle, async ({ Licensee, LicenseeService }, context) => {
    const { number, active } = bundle.inputData;
    assertSafeNumber(number);
    assertYesOrNo(active, 'Active');
    const change = Licensee({ active });
    return toRecord(await LicenseeService.update(context, number, change), outputFields);
});

module.exports = {
    key: 'set_licensee_active',
    noun: 'Licensee',
    display: { label: 'Activate or Deactivate Licensee', description: 'Turns a licensee on or off.' },
    operation: {
        inputFields: [
            {
                key: 'number', label: 'Licensee Number', type: 'string', required: true, dynamic: 'new_licensee.number.label',
            },
            {
                key: 'active', label: 'Active', type: 'boolean', required: true, helpText: 'No deactivates the licensee.',
            },
        ],
        perform,
        sample,
        outputFields,
    },
};
