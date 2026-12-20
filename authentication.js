const { call, rawItems, entityOf } = require('./lib/netlicensing');

// The number of the vendor that owns the API Key, to tell connections apart.
// Only the admin role may list tokens; the others get a plain name. The tokens
// themselves are API Keys, so nothing but the vendor number leaves this function.
const vendorOf = async (api) => {
    try {
        const body = await api.send('get', 'token', { filter: 'page=0;items=1' });
        const [token] = rawItems(body, 'Token').map(entityOf);
        return token?.vendorNumber || 'API Key';
    } catch (error) {
        if (error.response?.status === 403) return 'API Key';
        throw error;
    }
};

const test = (z, bundle) => call(z, bundle, async (api) => {
    // Every API Key role may list products.
    await api.send('get', 'product', { filter: 'page=0;items=1' });
    return { connected: true, account: await vendorOf(api) };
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
            helpText: 'Create an API Key in the [NetLicensing Console](https://ui.netlicensing.io/#/settings). The triggers, and the steps for notifications, payment methods, finding or deleting tokens, creating API Key tokens and changing transactions, need the admin role. [About API Key roles](https://netlicensing.io/wiki/security).',
        },
    ],
};
