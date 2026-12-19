const webhook = require('../lib/webhook');
const licensee = require('../lib/licensee');
const { loose } = require('../lib/netlicensing');

// Which modules are running out is only in the payload. A licensee can change
// more than once, so the id holds the time of the change too.
const extend = (record, { entities, timestamp }) => ({
    ...record,
    id: `${record.number}-${timestamp || Date.now()}`,
    modules: (entities?.ProductModuleValidation || []).map((module) => Object.fromEntries(
        Object.entries(module).map(([name, value]) => [name, /(number|name)$/i.test(name) ? value : loose(value)]),
    )),
});

module.exports = {
    key: 'warning_level_changed',
    noun: 'Licensee',
    display: { label: 'Warning Level Changed', description: 'Triggers when the warning level of a licensee changes, for example when licenses run out.' },
    operation: {
        ...webhook({ event: 'WARNING_LEVEL_CHANGED', resource: licensee, extend }),
        sample: {
            ...licensee.sample, modules: [{ productModuleNumber: 'M-EXAMPLE', warningLevel: 'YELLOW', valid: true }],
        },
        outputFields: [
            ...licensee.outputFields,
            { key: 'modules[]productModuleNumber', label: 'Module Number' },
            { key: 'modules[]productModuleName', label: 'Module Name' },
            { key: 'modules[]licensingModel', label: 'Licensing Model' },
            { key: 'modules[]warningLevel', label: 'Warning Level' },
            { key: 'modules[]valid', label: 'Module Valid', type: 'boolean' },
        ],
    },
};
