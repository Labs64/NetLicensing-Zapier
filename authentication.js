const { call } = require('./lib/netlicensing');

const test = (z, bundle) => call(z, bundle, async ({ ProductService }, context) => {
    // Every API Key role may list products.
    await ProductService.list(context, 'page=0;items=1');
    return { connected: true };
});

module.exports = {
    type: 'custom',
    test,
    // Zapier asks for a variable here (D003), but the only data to show is the
    // API Key, which must not appear in the label.
    connectionLabel: 'NetLicensing API Key',
    fields: [
        {
            key: 'apiKey',
            label: 'API Key',
            // Zapier blocks promotion if the type differs from the published version.
            type: 'string',
            required: true,
            helpText: 'Create an API Key in the [NetLicensing Console](https://ui.netlicensing.io/#/settings). The New Licensee and New License triggers need the admin role. [About API Key roles](https://netlicensing.io/wiki/security).',
        },
    ],
};
