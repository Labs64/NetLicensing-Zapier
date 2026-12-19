// Hidden: replaced by Activate Licensee and Deactivate Licensee. Zaps made with
// earlier versions still run it.
const licensee = require('../lib/licensee');
const {
    call, assertSafeNumber, toYesOrNo, recordsOf,
} = require('../lib/netlicensing');

const perform = (z, bundle) => call(z, bundle, async (api) => {
    const { number, active } = bundle.inputData;
    assertSafeNumber(number);
    const body = await api.send('post', `${licensee.path}/${number}`, { active: toYesOrNo(active, 'Active') });
    return recordsOf(licensee, body)[0];
});

module.exports = {
    key: 'set_licensee_active',
    noun: 'Licensee',
    display: { label: 'Activate or Deactivate Licensee', description: 'Turns a licensee on or off.', hidden: true },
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
        sample: licensee.sample,
        outputFields: licensee.outputFields,
    },
};
