// Hidden: replaced by Activate License and Deactivate License. Zaps made with
// earlier versions still run it.
const license = require('../lib/license');
const {
    call, assertSafeNumber, toYesOrNo, recordsOf,
} = require('../lib/netlicensing');

const perform = (z, bundle) => call(z, bundle, async (api) => {
    const { number, active } = bundle.inputData;
    assertSafeNumber(number);
    const body = await api.send('post', `${license.path}/${number}`, { active: toYesOrNo(active, 'Active') });
    return recordsOf(license, body)[0];
});

module.exports = {
    key: 'set_license_active',
    noun: 'License',
    display: { label: 'Activate or Deactivate License', description: 'Turns a license on or off.', hidden: true },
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
        sample: license.sample,
        outputFields: license.outputFields,
    },
};
