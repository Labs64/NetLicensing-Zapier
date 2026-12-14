const {
    call, assertSafeNumber, asSentModules, pick,
} = require('../lib/netlicensing');

const dryRunField = {
    key: 'dryRun', label: 'Dry Run', type: 'boolean', helpText: 'Checks without saving anything: no trial starts, and no session or quota is used.',
};

const perform = (z, bundle) => call(z, bundle, async ({ LicenseeService, ValidationParameters }, context) => {
    const { number, productNumber } = bundle.inputData;
    assertSafeNumber(number);
    const parameters = ValidationParameters();
    if (productNumber) parameters.setProductNumber(productNumber);
    if (pick(bundle.inputData, [dryRunField]).dryRun === 'true') parameters.setDryRun(true);

    const result = await LicenseeService.validate(context, number, parameters);
    const modules = asSentModules(Object.values(result.getValidators()));
    return {
        id: number,
        licenseeNumber: number,
        anyValid: modules.some((module) => module.valid === true),
        allValid: modules.length > 0 && modules.every((module) => module.valid === true),
        ttl: result.getTtl()?.toISOString(),
        modules,
    };
});

module.exports = {
    key: 'validate_licensee',
    noun: 'Licensee',
    display: { label: 'Validate Licensee', description: 'Checks which product modules a licensee may use. Can start a trial or use quota: turn on Dry Run to test.' },
    operation: {
        inputFields: [
            {
                key: 'number', label: 'Licensee Number', type: 'string', required: true, dynamic: 'new_licensee.number.label',
            },
            {
                key: 'productNumber', label: 'Product Number', type: 'string', dynamic: 'new_product.number.label', helpText: 'Lets NetLicensing create an unknown licensee for this product, if the product allows it.',
            },
            dryRunField,
        ],
        perform,
        sample: {
            id: 'C-EXAMPLE', licenseeNumber: 'C-EXAMPLE', anyValid: true, allValid: true, modules: [{ productModuleNumber: 'M-EXAMPLE', valid: true }],
        },
        outputFields: [
            { key: 'id', label: 'ID', type: 'string' },
            { key: 'licenseeNumber', label: 'Licensee Number' },
            { key: 'anyValid', label: 'Any Module Valid', type: 'boolean' },
            { key: 'allValid', label: 'All Modules Valid', type: 'boolean' },
            { key: 'ttl', label: 'Result Valid Until', type: 'datetime' },
            { key: 'modules[]productModuleNumber', label: 'Module Number' },
            { key: 'modules[]valid', label: 'Module Valid', type: 'boolean' },
        ],
    },
};
