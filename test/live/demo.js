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

// Every value has the type its output field declares, on real data too.
const JS_TYPES = { boolean: 'boolean', number: 'number', integer: 'number' };
const assertTypes = (key, operation, record) => {
    for (const field of operation.outputFields.filter((f) => !f.key.includes('[]') && !f.key.includes('__'))) {
        const value = record[field.key];
        if (value === null || value === undefined) continue;
        assert.equal(typeof value, JS_TYPES[field.type] || (field.type ? 'string' : typeof value), `${key}.${field.key}`);
    }
};

// Runs a search or action, and checks the types of what it returns.
const step = async (name, inputData = {}) => {
    const [group, key] = name.split('.');
    const { operation } = App[group][key];
    const result = await perform(operation, inputData);
    for (const record of [result].flat()) assertTypes(key, operation, record);
    return result;
};
const only = async (name, inputData) => (await step(name, inputData))[0];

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

// Deleting the product also deletes its modules, templates, licensees and
// licenses. This is the delete step, checked here as it has to run last.
after(async () => {
    assert.equal((await step('creates.delete_product', { number: id('P'), forceCascade: true })).deleted, true);
    assert.deepEqual(await step('searches.find_product', { number: id('P') }), []);
});

describe(`live account, run ${run}`, () => {
    it('authenticates', async () => {
        const { connected, account } = await appTester(App.authentication.test, { authData });
        assert.equal(connected, true);
        // A key of your own connects your vendor, not the demo one.
        if (apiKey) assert.ok(account);
        else assert.equal(account, 'VDEMO');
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
            // A second license of this type on the same customer would make the
            // validation of the later tests fail with "Duplicate license of type".
            await client.LicenseService.delete(admin, id('W')).catch(() => {});
        }
    });

    it('updates a product with volume discounts and a custom property', async () => {
        const updated = await step('creates.update_product', {
            number: id('P'), description: 'Demo product', discount: ['100.00;EUR;10%'], customProperties: { demoRun: run },
        });
        assert.equal(updated.description, 'Demo product');
        assert.equal(updated.demoRun, run);
        assert.equal(updated.discounts[0].totalPrice, 100);
        const found = await only('searches.find_products', { limit: 1000 });
        assert.ok(found.results.some((r) => r.id === id('P')));
    });

    it('creates, finds, lists and updates a product module', async () => {
        const created = await step('creates.create_product_module', {
            productNumber: id('P'), number: id('F'), name: 'Floating', licensingModel: 'Floating', maxCheckoutValidity: 3600,
        });
        assert.equal(created.maxCheckoutValidity, 3600);
        assert.equal((await only('searches.find_product_module', { number: id('F') })).name, 'Floating');
        const list = await only('searches.find_product_modules', { productNumber: id('P') });
        assert.ok(list.results.every((r) => r.productNumber === id('P')));
        assert.equal((await step('creates.update_product_module', { number: id('F'), yellowThreshold: 50 })).yellowThreshold, 50);
        const dropdown = await perform(App.triggers.product_module_list.operation);
        assert.ok(dropdown.length > 0);
    });

    it('creates, finds, lists and updates a license template', async () => {
        const created = await step('creates.create_license_template', {
            productModuleNumber: id('F'), number: id('FT'), name: 'Two sessions', licenseType: 'FLOATING', maxSessions: 2, price: '0', currency: 'EUR',
        });
        assert.equal(created.maxSessions, 2);
        assert.equal((await only('searches.find_license_template', { number: id('FT') })).licenseType, 'FLOATING');
        const list = await only('searches.find_license_templates', { productModuleNumber: id('F') });
        assert.deepEqual(list.results.map((r) => r.number), [id('FT')]);
        assert.equal((await step('creates.update_license_template', { number: id('FT'), name: 'Sessions' })).name, 'Sessions');
    });

    it('checks a floating session out with module parameters', async () => {
        await step('creates.create_license', {
            licenseeNumber: id('C'), licenseTemplateNumber: id('FT'), number: id('FL'), active: true,
        });
        const result = await step('creates.validate_licensee', {
            number: id('C'), moduleParameters: [{ productModuleNumber: id('F'), sessionId: run, action: 'checkOut' }],
        });
        assert.ok(result.modules.some((m) => m.productModuleNumber === id('F') && m.valid === true));
    });

    it('finds, lists, updates, deactivates and activates licenses and licensees', async () => {
        assert.equal((await only('searches.find_license', { number: id('FL') })).licenseeNumber, id('C'));
        const licenses = await only('searches.find_licenses', { licenseeNumber: id('C') });
        assert.ok(licenses.results.every((r) => r.licenseeNumber === id('C')));
        assert.equal((await step('creates.update_license', { number: id('FL'), name: 'Renamed' })).name, 'Renamed');
        const licensees = await only('searches.find_licensees', { productNumber: id('P') });
        assert.deepEqual(licensees.results.map((r) => r.number), [id('C')]);
        assert.equal((await step('creates.update_licensee', { number: id('C'), aliases: `alias-${run}` })).id, id('C'));
        for (const [kind, number] of [['license', id('FL')], ['licensee', id('C')]]) {
            assert.equal((await step(`creates.deactivate_${kind}`, { number })).active, false);
            assert.equal((await step(`creates.activate_${kind}`, { number })).active, true);
        }
    });

    it('transfers the licenses of one licensee to another', async () => {
        await step('creates.create_licensee', { productNumber: id('P'), number: id('C2') });
        await step('creates.create_license', {
            licenseeNumber: id('C2'), licenseTemplateNumber: id('T'), number: id('L2'), active: true,
        });
        await step('creates.update_licensee', { number: id('C2'), markedForTransfer: true });
        assert.equal((await step('creates.transfer_licenses', { number: id('C'), sourceLicenseeNumber: id('C2') })).success, true);
        assert.equal((await only('searches.find_license', { number: id('L2') })).licenseeNumber, id('C'));
        assert.deepEqual(await step('searches.find_licensee', { number: id('C2') }), [], 'the source licensee is gone');
    });

    it('creates, finds, lists, updates, obtains and deletes a bundle', async () => {
        await step('creates.create_bundle', {
            number: id('B'), name: 'Bundle', licenseTemplateNumbers: [id('T')], price: '10', currency: 'EUR',
        });
        try {
            assert.equal((await only('searches.find_bundle', { number: id('B') })).price, 10);
            assert.ok((await only('searches.find_bundles', { limit: 1000 })).results.some((r) => r.id === id('B')));
            assert.equal((await step('creates.update_bundle', { number: id('B'), description: 'Demo' })).description, 'Demo');
            const obtained = await step('creates.obtain_bundle', { number: id('B'), licenseeNumber: id('C') });
            assert.equal(obtained.count, 1);
            assert.equal(obtained.licenses[0].licenseeNumber, id('C'));
        } finally {
            assert.equal((await step('creates.delete_bundle', { number: id('B') })).deleted, true);
        }
    });

    it('creates, finds, lists and deletes a shop token', async () => {
        const created = await step('creates.create_token', { tokenType: 'SHOP', licenseeNumber: id('C') });
        try {
            assert.match(created.shopURL, /^https:/);
            assert.equal((await only('searches.find_token', { number: created.number })).tokenType, 'SHOP');
            const list = await only('searches.find_tokens', { tokenType: 'SHOP', limit: 1000 });
            assert.ok(list.results.every((r) => r.tokenType === 'SHOP'));
        } finally {
            await step('creates.delete_token', { number: created.number });
        }
    });

    // Transactions cannot be deleted, so this only reads the ones NetLicensing
    // made for the licenses above.
    it('finds and lists transactions', async () => {
        const list = await only('searches.find_transactions', { licenseeNumber: id('C') });
        assert.ok(list, 'no transaction for the licensee');
        const [first] = list.results;
        assert.equal((await only('searches.find_transaction', { number: first.number })).id, first.number);
    });

    it('creates, finds, lists, updates and deletes a notification', async () => {
        const created = await step('creates.create_notification', {
            number: id('N'), name: 'Zapier demo', events: ['LICENSEE_CREATED', 'LICENSE_CREATED'], endpoint: 'https://example.com/zapier-demo',
        });
        try {
            assert.equal(created.events, 'LICENSEE_CREATED,LICENSE_CREATED');
            assert.equal((await only('searches.find_notification', { number: id('N') })).protocol, 'WEBHOOK');
            assert.ok((await only('searches.find_notifications', {})).results.some((r) => r.id === id('N')));
            assert.equal((await step('creates.update_notification', { number: id('N'), active: false })).active, false);
        } finally {
            await step('creates.delete_notification', { number: id('N') });
        }
    });

    // Reading only: changing them would change how the account is paid.
    it('finds and lists payment methods', async () => {
        const { results } = await only('searches.find_payment_methods', {});
        assert.equal((await only('searches.find_payment_method', { number: results[0].number })).id, results[0].number);
    });

    it('finds the reference lists and the report data', async () => {
        for (const key of ['find_countries', 'find_currencies', 'find_license_types', 'find_licensing_models']) {
            assert.ok((await only(`searches.${key}`)).count > 1, key);
        }
        assert.equal((await only('searches.find_countries', { match: 'de' })).results[0].isEu, true);
        for (const reportName of ['requests-day', 'licenses-revenue-day', 'revenue-license-type']) {
            const report = await only('searches.find_report', { reportName });
            assert.ok(JSON.parse(report.series[0].data).length >= 0, reportName);
        }
    });

    it('finds a pricing table and a promo code discount', async () => {
        await step('creates.create_product_module', {
            productNumber: id('P'),
            number: id('PT'),
            name: 'Pricing',
            licensingModel: 'PricingTable',
            customProperties: { skudef: JSON.stringify({ skudef: [{ number: 'FEATURE01', name: 'Feature 1', type: 'FEATURE' }] }) },
        });
        const table = await only('searches.find_pricing_table', { number: id('PT') });
        assert.match(table.html, /</);
        await step('creates.create_product_module', {
            productNumber: id('P'), number: id('D'), name: 'Discounts', licensingModel: 'Discount',
        });
        await step('creates.create_license_template', {
            productModuleNumber: id('D'), number: id('DT'), name: 'Promo', licenseType: 'FEATURE', promoCode: `ZD${run}`, discountType: 'PERCENT', discountAmount: 10,
        });
        const discount = await only('searches.find_promo_discount', { number: id('P'), promoCode: `ZD${run}` });
        assert.equal(discount.discountAmount, 10);
    });

    it('keeps only the entries a custom filter matches', async () => {
        const find = async (name) => (await perform(App.searches.find_licensees.operation, { customFilters: { name } }))[0];
        assert.ok((await find('Demo customer')).results.every((r) => r.name === 'Demo customer'));
        assert.equal(await find(`Nobody ${run}`), undefined);
    });

    it('finds nothing under a number that does not exist, or that matches nothing', async () => {
        const none = `NONE-${run}`;
        assert.deepEqual(await step('searches.find_licenses', { licenseeNumber: none }), []);
        assert.deepEqual(await step('searches.find_pricing_table', { number: none }), []);
        assert.deepEqual(await step('searches.find_pricing_table', { number: id('F') }), []);
        assert.deepEqual(await step('searches.find_payment_method', { number: 'STRIPE_OLD' }), []);
    });

    it('matches a custom filter with the values a step returns', async () => {
        const template = await only('searches.find_license_template', { number: id('T') });
        const { results } = await only('searches.find_license_templates', {
            productModuleNumber: template.productModuleNumber, customFilters: { id: template.id, price: String(template.price) },
        });
        assert.deepEqual(results.map((r) => r.number), [id('T')]);
    });

    it('fills the Product and Licensee dropdowns a page at a time, without API Keys in the token one', async () => {
        for (const key of ['new_product', 'new_licensee']) {
            const records = await appTester(App.triggers[key].operation.perform, { authData, meta: { isFillingDynamicDropdown: true, page: 0 } });
            assert.ok(records.length > 0 && records.length <= 100, key);
        }
        assert.ok((await perform(App.triggers.token_list.operation)).every((r) => r.tokenType !== 'APIKEY'));
    });

    it('finds no discount for a promo code that does not exist', async () => {
        assert.deepEqual(await step('searches.find_promo_discount', { number: id('P'), promoCode: `NONE${run}` }), []);
    });

    it('counts a Multi-Feature module only with a licensed feature', async () => {
        await step('creates.create_product', { number: id('MFP'), name: 'Zapier demo features', version: '1.0', active: true });
        try {
            await step('creates.create_product_module', {
                productNumber: id('MFP'), number: id('MFM'), name: 'Features', licensingModel: 'MultiFeature',
            });
            await step('creates.create_license_template', {
                productModuleNumber: id('MFM'), number: id('MFT'), name: 'Feature', licenseType: 'FEATURE', price: '0', currency: 'EUR',
            });
            await step('creates.create_licensee', { productNumber: id('MFP'), number: id('MFC') });
            const without = await step('creates.validate_licensee', { number: id('MFC') });
            assert.equal(without.modules[0].valid, true);
            assert.deepEqual([without.anyValid, without.allValid], [false, false]);
            await step('creates.create_license', { licenseeNumber: id('MFC'), licenseTemplateNumber: id('MFT'), number: id('MFL'), active: true });
            const licensed = await step('creates.validate_licensee', { number: id('MFC') });
            assert.deepEqual([licensed.anyValid, licensed.allValid], [true, true]);
        } finally {
            await step('creates.delete_product', { number: id('MFP'), forceCascade: true });
        }
    });

    it('registers and removes the webhooks of all four events, and lists samples', async () => {
        for (const key of ['license_created', 'licensee_created', 'transaction_processed', 'warning_level_changed']) {
            const { operation } = App.triggers[key];
            const data = await appTester(operation.performSubscribe, { authData, targetUrl: 'https://example.com/zapier-demo' });
            await appTester(operation.performUnsubscribe, { authData, subscribeData: data });
            const samples = await appTester(operation.performList, { authData });
            for (const record of samples.slice(0, 5)) assertTypes(key, operation, record);
        }
    });

    it('deletes a license, a template, a module and a licensee', async () => {
        await step('creates.create_licensee', { productNumber: id('P'), number: id('C3') });
        for (const [kind, number] of [['license', id('FL')], ['licensee', id('C3')], ['license_template', id('DT')], ['product_module', id('D')]]) {
            assert.equal((await step(`creates.delete_${kind}`, { number, forceCascade: true })).deleted, true);
            assert.deepEqual(await step(`searches.find_${kind}`, { number }), []);
        }
    });

    it('shows why a duplicate is refused', async () => {
        await assert.rejects(
            perform(App.creates.create_product.operation, { number: id('P'), name: 'Again', version: '1.0' }),
            /already exists/,
        );
    });
});
