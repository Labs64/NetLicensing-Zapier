// The reference lists of NetLicensing. They are not paged.
const list = (key, pluralKey, plural, path, type, sample, outputFields, matchLabel = 'Name') => ({
    key, pluralKey, noun: plural, plural, path: `utility/${path}`, type, unpaged: true, matchLabel, sample, outputFields: [{ key: 'id', label: 'ID', type: 'string' }, ...outputFields],
});

const name = { key: 'name', label: 'Name' };

module.exports = {
    countries: list('country', 'countries', 'Countries', 'countries', 'Country', {
        id: 'Germany', code: 'DE', name: 'Germany', vatPercent: 19, isEu: true,
    }, [
        { key: 'code', label: 'Code' }, name,
        { key: 'vatPercent', label: 'VAT Percent', type: 'number' },
        { key: 'isEu', label: 'Is EU', type: 'boolean' },
    ], 'Code or Name'),
    currencies: list('currency', 'currencies', 'Currencies', 'currencies', 'Currency', { id: 'EUR', name: 'EUR' }, [name]),
    licenseTypes: list('license_type', 'license_types', 'License Types', 'licenseTypes', 'LicenseType', { id: 'FEATURE', name: 'FEATURE' }, [name]),
    licensingModels: list('licensing_model', 'licensing_models', 'Licensing Models', 'licensingModels', 'LicensingModelProperties', { id: 'Subscription', name: 'Subscription' }, [name]),
};
