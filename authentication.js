const { call } = require('./lib/netlicensing');

// The number of the vendor that owns the API Key, to tell connections apart.
// Only the admin role may list tokens; the others get a plain name. The tokens
// themselves are API Keys, so nothing but the vendor number leaves this function.
const vendorOf = async ({ TokenService }, context) => {
    try {
        const [token] = await TokenService.list(context, 'page=0;items=1');
        return token?.vendorNumber || 'API Key';
    } catch (error) {
        if (error.response?.status === 403) return 'API Key';
        throw error;
    }
};

const test = (z, bundle) => call(z, bundle, async (client, context) => {
    // Every API Key role may list products.
    await client.ProductService.list(context, 'page=0;items=1');
    return { connected: true, account: await vendorOf(client, context) };
});

module.exports = {
    type: 'custom',
    test,
    // The label names the vendor, never the API Key (D003).
    connectionLabel: 'NetLicensing {{bundle.inputData.account}}',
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
