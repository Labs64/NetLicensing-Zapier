const licenseTemplate = require('../lib/licenseTemplate');
const steps = require('../lib/steps');

module.exports = {
    // The dropdown of license templates is in triggers/LicenseTemplate.js.
    triggers: [],
    searches: [
        steps.find(licenseTemplate),
        steps.findMany(licenseTemplate, { scope: [{ key: 'productModuleNumber', label: 'Product Module Number', type: 'string', dynamic: 'product_module_list.number.label' }] }),
    ],
    creates: [steps.create(licenseTemplate), steps.update(licenseTemplate), steps.remove(licenseTemplate)],
};
