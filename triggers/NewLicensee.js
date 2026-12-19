// Hidden: fills the Licensee Number dropdown, a page at a time. Zaps made with
// earlier versions still poll it, and then it reads every page.
const licensee = require('../lib/licensee');
const {
    call, listAll, listPage, withLabel,
} = require('../lib/netlicensing');

const perform = (z, bundle) => call(z, bundle, async (api) => {
    const { isFillingDynamicDropdown, page } = bundle.meta || {};
    if (isFillingDynamicDropdown) return withLabel((await listPage(api, licensee, page)).records);
    // A poll has one page: the whole list.
    return page > 0 ? [] : withLabel(await listAll(api, licensee));
});

module.exports = {
    key: 'new_licensee',
    noun: 'Licensee',
    display: { label: 'New Licensee (Polling)', description: 'Triggers when a new licensee is created, by checking on a schedule.', hidden: true },
    operation: {
        canPaginate: true,
        perform,
        sample: { ...licensee.sample, label: `${licensee.sample.name} (${licensee.sample.number})` },
        outputFields: [...licensee.outputFields, { key: 'label', label: 'Name and Number' }],
    },
};
