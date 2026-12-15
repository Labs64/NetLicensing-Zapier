// Runs the integration against the public NetLicensing demo account (demo/demo).
// It creates entities numbered ZAPIER-DEMO-* and deletes them again.
//
// API Keys of the demo account may only read products, so the app's requests are
// signed with demo/demo. Set NETLICENSING_API_KEY to a key of a test account of
// your own to run everything with real API Key authentication.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const zapier = require('zapier-platform-core');
const App = require('../../index');

const appTester = zapier.createAppTester(App);
const run = Math.random().toString(36).slice(2, 8).toUpperCase();
const id = (kind) => `ZAPIER-DEMO-${kind}-${run}`;

const apiKey = process.env.NETLICENSING_API_KEY;
const authData = { apiKey: apiKey || 'replaced-by-demo-login' };

let client;
let admin;
const perform = (operation, inputData = {}) => appTester(operation.perform, { authData, inputData });

before(async () => {
    client = await import('netlicensing-client');
    admin = client.Context();
    if (apiKey) {
        admin.setSecurityMode(client.Constants.SecurityMode.APIKEY_IDENTIFICATION);
        admin.setApiKey(apiKey);
        return;
    }
    admin.setSecurityMode(client.Constants.SecurityMode.BASIC_AUTHENTICATION);
    admin.setUsername('demo');
    admin.setPassword('demo');
    client.Service.getAxiosInstance().interceptors.request.use((request) => {
        request.headers.Authorization = `Basic ${Buffer.from('demo:demo').toString('base64')}`;
        return request;
    });
});

// Deleting the product also deletes its modules, templates, licensees and licenses.
after(() => client.ProductService.delete(admin, id('P'), true));

describe(`live account, run ${run}`, () => {
    it('authenticates', async () => {
        assert.deepEqual(await appTester(App.authentication.test, { authData }), { connected: true, account: 'VDEMO' });
    });

    it('does not find a product that does not exist yet', async () => {
        assert.deepEqual(await perform(App.searches.find_product.operation, { number: id('P') }), []);
    });

    it('creates, finds and lists a product', async () => {
        const created = await perform(App.creates.create_product.operation, {
            number: id('P'), name: 'Zapier demo', version: '1.0', active: true,
        });
        assert.equal(created.id, id('P'));
        assert.equal((await perform(App.searches.find_product.operation, { number: id('P') }))[0].active, true);
        assert.ok((await perform(App.triggers.new_product.operation)).some((r) => r.id === id('P')));
    });

    it('creates, finds and lists a licensee', async () => {
        const created = await perform(App.creates.create_licensee.operation, {
            productNumber: id('P'), number: id('C'), name: 'Demo customer', email: 'demo@example.com',
        });
        assert.equal(created.id, id('C'));
        assert.equal((await perform(App.searches.find_licensee.operation, { number: id('C') }))[0].email, 'demo@example.com');
        assert.ok((await perform(App.triggers.new_licensee.operation)).some((r) => r.id === id('C')));
    });

    it('creates a license', async () => {
        const productModule = client.ProductModule({
            number: id('M'), name: 'Module', active: true, licensingModel: 'TryAndBuy',
        });
        await client.ProductModuleService.create(admin, id('P'), productModule);
        const template = client.LicenseTemplate({
            number: id('T'), name: 'Template', active: true, licenseType: 'FEATURE', price: 0, currency: 'EUR',
        });
        await client.LicenseTemplateService.create(admin, id('M'), template);

        const license = await perform(App.creates.create_license.operation, {
            licenseeNumber: id('C'), licenseTemplateNumber: id('T'), number: id('L'), active: true,
        });
        assert.equal(license.id, id('L'));
    });

    it('lists the license template for the dropdown', async () => {
        const templates = await perform(App.triggers.license_template.operation);
        assert.ok(templates.some((r) => r.id === id('T')));
    });

    it('finds a licensee by email', async () => {
        const found = await perform(App.searches.find_licensee.operation, { email: 'DEMO@example.com' });
        assert.ok(found.some((r) => r.id === id('C')));
    });

    it('validates a licensee', async () => {
        const result = await perform(App.creates.validate_licensee.operation, { number: id('C') });
        assert.equal(result.modules[0].productModuleNumber, id('M'));
        assert.equal(typeof result.anyValid, 'boolean');
    });

    it('deactivates a license and a licensee, and turns them on again', async () => {
        for (const [operation, number] of [['set_license_active', id('L')], ['set_licensee_active', id('C')]]) {
            const { perform: change } = App.creates[operation].operation;
            assert.equal((await appTester(change, { authData, inputData: { number, active: false } })).active, false);
            assert.equal((await appTester(change, { authData, inputData: { number, active: true } })).active, true);
        }
    });

    it('registers and removes a webhook', async () => {
        const { operation } = App.triggers.licensee_created;
        const data = await appTester(operation.performSubscribe, { authData, targetUrl: 'https://example.com/zapier-demo' });
        try {
            assert.ok(data.number);
        } finally {
            await appTester(operation.performUnsubscribe, { authData, subscribeData: data });
        }
    });

    // Opt-in: it takes minutes, and the payload goes to webhook.site, a public
    // service, so use the demo account or an account with test data only.
    const webhooks = process.env.NETLICENSING_LIVE_WEBHOOK ? false : 'set NETLICENSING_LIVE_WEBHOOK=1';

    it('receives a webhook from NetLicensing', { skip: webhooks, timeout: 600000 }, async (t) => {
        const site = 'https://webhook.site';
        // Anonymous callers get few requests a minute, so wait when told to.
        const ask = async (path, method = 'GET') => {
            for (;;) {
                const response = await fetch(`${site}${path}`, { method, headers: { Accept: 'application/json' } });
                if (response.status !== 429) return response;
                await delay(20000);
            }
        };
        const { uuid } = await (await ask('/token', 'POST')).json();
        const { operation } = App.triggers.license_created;
        let data;
        try {
            data = await appTester(operation.performSubscribe, { authData, targetUrl: `${site}/${uuid}` });
            await perform(App.creates.create_license.operation, {
                number: id('W'), name: 'Webhook', licenseeNumber: id('C'), licenseTemplateNumber: id('T'), active: true,
            });
            let request;
            for (let attempt = 0; !request && attempt < 9; attempt += 1) {
                await delay(45000);
                const { data: requests } = await (await ask(`/token/${uuid}/requests`)).json();
                request = requests.find((entry) => entry.content?.includes('LICENSE_CREATED'));
            }
            assert.ok(request, 'NetLicensing did not call the webhook in time');
            t.diagnostic(`payload: ${request.content.slice(0, 600)}`);
            const [received] = await appTester(operation.perform, { authData, rawRequest: { content: request.content } });
            assert.equal(received.id, id('W'));
        } finally {
            if (data) await appTester(operation.performUnsubscribe, { authData, subscribeData: data });
            await ask(`/token/${uuid}`, 'DELETE');
        }
    });

    it('shows why a duplicate is refused', async () => {
        await assert.rejects(
            perform(App.creates.create_product.operation, { number: id('P'), name: 'Again', version: '1.0' }),
            /already exists/,
        );
    });
});
