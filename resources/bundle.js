const bundle = require('../lib/bundle');
const license = require('../lib/license');
const steps = require('../lib/steps');
const { assertSafeNumber, recordsOf } = require('../lib/netlicensing');

const obtainBundle = steps.step(
    'obtain_bundle',
    'Bundle',
    'Obtain Bundle',
    'Creates the licenses of a bundle for a licensee.',
    steps.operation(bundle, [
        steps.numberField(bundle),
        {
            key: 'licenseeNumber', label: 'Licensee Number', type: 'string', required: true, dynamic: 'new_licensee.number.label',
        },
        {
            key: 'transactionNumber', label: 'Transaction Number', type: 'string', dynamic: 'transaction_list.number.label', helpText: 'Links the licenses to an existing transaction.',
        },
    ], undefined, { id: 'B-EXAMPLE', count: 1, licenses: [license.sample] }, [
        steps.idField,
        { key: 'count', label: 'Count', type: 'integer' },
        ...license.outputFields.map((field) => ({ ...field, key: `licenses[]${field.key}` })),
    ]),
    async (api, { number, licenseeNumber, transactionNumber }) => {
        assertSafeNumber(number, 'Bundle Number');
        assertSafeNumber(licenseeNumber, 'Licensee Number');
        const body = await api.send('post', `bundle/${number}/obtain`, { licenseeNumber, ...(transactionNumber ? { transactionNumber } : {}) });
        const licenses = recordsOf(license, body);
        return { id: number, count: licenses.length, licenses };
    },
);

module.exports = {
    triggers: [steps.dropdown(bundle)],
    searches: [steps.find(bundle), steps.findMany(bundle)],
    creates: [steps.create(bundle), steps.update(bundle), steps.remove(bundle), obtainBundle],
};
