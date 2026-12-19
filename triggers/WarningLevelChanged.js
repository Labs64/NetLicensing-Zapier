const webhook = require('../lib/webhook');
const licensee = require('../lib/licensee');
const { loose } = require('../lib/netlicensing');

const LEVELS = ['RED', 'YELLOW', 'GREEN'];

// The licensee says which level each of its modules has now, as
// {"RED": ["M-1"], "YELLOW": [], "GREEN": []}.
const levelsOf = (summary) => {
    try {
        const lists = JSON.parse(summary);
        return new Map(LEVELS.flatMap((level) => (lists[level] || []).map((number) => [number, level])));
    } catch {
        return undefined;
    }
};

const moduleOf = (module) => Object.fromEntries(
    Object.entries(module).map(([name, value]) => [name, /(number|name)$/i.test(name) ? value : loose(value)]),
);

// Which modules changed is only in the payload, which NetLicensing does not
// sign, so their levels come from the licensee, if it has a summary. A test
// record has no payload: it lists the modules of the summary.
const modulesOf = (levels, entities) => {
    if (!entities) {
        return [...(levels || [])].map(([productModuleNumber, warningLevel]) => ({
            productModuleNumber, productModuleName: null, licensingModel: null, warningLevel, valid: null,
        }));
    }
    const claimed = (entities.ProductModuleValidation || []).map(moduleOf);
    if (!levels) return claimed;
    return claimed
        .filter(({ productModuleNumber }) => levels.has(productModuleNumber))
        .map((module) => ({ ...module, warningLevel: levels.get(module.productModuleNumber) }));
};

// A licensee can change more than once, so the id holds the time of the change.
const extend = (record, { entities, timestamp }) => ({
    ...record,
    id: `${record.number}-${timestamp || Date.now()}`,
    modules: modulesOf(levelsOf(record.warningLevelSummary), entities),
});

// Test records with warnings first, so that the editor has modules to show.
const urgency = ({ modules }) => Math.min(LEVELS.length, ...modules.map(({ warningLevel }) => LEVELS.indexOf(warningLevel)));
const order = (records) => [...records].sort((a, b) => urgency(a) - urgency(b));

module.exports = {
    key: 'warning_level_changed',
    noun: 'Licensee',
    display: { label: 'Warning Level Changed', description: 'Triggers when the warning level of a licensee changes, for example when licenses run out.' },
    operation: {
        ...webhook({ event: 'WARNING_LEVEL_CHANGED', resource: licensee, extend, order }),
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
