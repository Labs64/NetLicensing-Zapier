const licensee = require('../lib/licensee');
const steps = require('../lib/steps');
const { assertSafeNumber } = require('../lib/netlicensing');

const transferLicenses = steps.step(
    'transfer_licenses',
    'Licensee',
    'Transfer Licenses',
    'Transfers the licenses of one licensee to another, and removes the source licensee.',
    steps.operation(licensee, [
        { ...steps.numberField(licensee), label: 'Target Licensee Number' },
        {
            key: 'sourceLicenseeNumber', label: 'Source Licensee Number', type: 'string', required: true, dynamic: 'new_licensee.number.label', helpText: 'Must be marked for transfer and belong to the same product. NetLicensing deletes it after the transfer.',
        },
    ], undefined, {
        id: 'C-EXAMPLE', number: 'C-EXAMPLE', sourceLicenseeNumber: 'C-SOURCE', success: true,
    }, [
        steps.idField, { key: 'number', label: 'Target Licensee Number' }, { key: 'sourceLicenseeNumber', label: 'Source Licensee Number' }, { key: 'success', label: 'Success', type: 'boolean' },
    ]),
    async (api, { number, sourceLicenseeNumber }) => {
        assertSafeNumber(number, 'Target Licensee Number');
        assertSafeNumber(sourceLicenseeNumber, 'Source Licensee Number');
        await api.send('post', `licensee/${number}/transfer`, { sourceLicenseeNumber });
        return {
            id: number, number, sourceLicenseeNumber, success: true,
        };
    },
);

module.exports = {
    triggers: [],
    searches: [
        steps.findMany(licensee, { scope: [{ key: 'productNumber', label: 'Product Number', type: 'string', dynamic: 'new_product.number.label' }] }),
    ],
    creates: [
        steps.update(licensee), steps.remove(licensee), steps.toggle(licensee, true), steps.toggle(licensee, false), transferLicenses,
    ],
};
