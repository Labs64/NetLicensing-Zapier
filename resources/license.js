const license = require('../lib/license');
const steps = require('../lib/steps');

module.exports = {
    // The dropdown of licenses is in triggers/License.js.
    triggers: [],
    searches: [
        steps.find(license),
        steps.findMany(license, { scope: [{ key: 'licenseeNumber', label: 'Licensee Number', type: 'string', dynamic: 'new_licensee.number.label' }] }),
    ],
    creates: [steps.update(license), steps.remove(license), steps.toggle(license, true), steps.toggle(license, false)],
};
