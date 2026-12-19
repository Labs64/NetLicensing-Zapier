// Hidden: fills the Licensee Number dropdown. It reads every page, because Zaps
// made with earlier versions still poll it.
const licensee = require('../lib/licensee');
const { call, listAll, withLabel } = require('../lib/netlicensing');

const perform = (z, bundle) => call(z, bundle, async (api) => withLabel(await listAll(api, licensee)));

module.exports = {
    key: 'new_licensee',
    noun: 'Licensee',
    display: { label: 'New Licensee (Polling)', description: 'Triggers when a new licensee is created, by checking on a schedule.', hidden: true },
    operation: {
        perform,
        sample: { ...licensee.sample, label: `${licensee.sample.name} (${licensee.sample.number})` },
        outputFields: [...licensee.outputFields, { key: 'label', label: 'Name and Number' }],
    },
};
