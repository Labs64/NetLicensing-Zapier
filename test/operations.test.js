// Every NetLicensing operation the n8n node offers, the Zapier step for it and
// the request that step sends.
const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { default: nock } = require('nock');
const zapier = require('zapier-platform-core');
const App = require('../index');

const appTester = zapier.createAppTester(App);
const authData = { apiKey: 'test-key' };

nock.disableNetConnect();
afterEach(() => nock.cleanAll());

const item = (type, values = { number: 'N1' }, list = []) => ({
    type, list, property: Object.entries(values).map(([name, value]) => ({ name, value })),
});
const page = (items, totalpages = 1) => ({
    infos: { info: [] }, items: { item: items, totalpages: String(totalpages) },
});

const searchParams = (text) => {
    const out = {};
    for (const [key, value] of new URLSearchParams(text)) out[key] = key in out ? [out[key], value].flat() : value;
    return out;
};

// Runs a step against a fake API and returns what it sent and what it returned.
const run = async (step, inputData, { status = 200, reply, headers } = {}) => {
    const sent = [];
    const api = nock('https://go.netlicensing.io');
    for (const method of ['get', 'post', 'delete']) {
        api[method](/.*/).times(20).reply(async (request) => {
            const url = new URL(request.url);
            const body = await request.clone().text();
            sent.push({
                method: request.method,
                path: url.pathname.replace('/core/v2/rest/', ''),
                query: searchParams(url.search),
                form: searchParams(body),
                accept: request.headers.get('accept'),
            });
            return [status, reply, headers];
        });
    }
    const [group, key] = step.split('.');
    try {
        const result = await appTester(App[group][key].operation.perform, { authData, inputData, meta: { page: 0 } });
        return { sent, result };
    } finally {
        nock.cleanAll();
    }
};

const paged = (filter = '') => ({ filter: `${filter}${filter && ';'}page=0;items=100` });

// [resource, operation, step, input, method, path, query or form, reply]
const OPERATIONS = [
    ['product', 'create', 'creates.create_product', { name: 'P', version: '1', discount: ['100.00;EUR;10%', '200.00;EUR;20%'], vatMode: 'NET' },
        'POST', 'product', { name: 'P', version: '1', discount: ['100.00;EUR;10%', '200.00;EUR;20%'], vatMode: 'NET' }, 'Product'],
    ['product', 'get', 'searches.find_product', { number: 'P1' }, 'GET', 'product/P1', {}, 'Product'],
    ['product', 'list', 'searches.find_products', {}, 'GET', 'product', paged(), 'Product'],
    ['product', 'update', 'creates.update_product', { number: 'P1', newNumber: 'P2', licenseeAutoCreate: 'no', customProperties: { erp: '7' } },
        'POST', 'product/P1', { number: 'P2', licenseeAutoCreate: 'false', erp: '7' }, 'Product'],
    ['product', 'delete', 'creates.delete_product', { number: 'P1', forceCascade: 'yes' }, 'DELETE', 'product/P1', { forceCascade: 'true' }],
    ['product', 'resolveDiscount', 'searches.find_promo_discount', { number: 'P1', promoCode: 'SAVE10', cartTotal: '49.90' },
        'POST', 'product/P1/discount/SAVE10/resolve', { cartTotal: '49.90' }, 'LicenseTemplate'],

    ['productModule', 'create', 'creates.create_product_module', { productNumber: 'P1', name: 'M', licensingModel: 'Floating', maxCheckoutValidity: 60 },
        'POST', 'productmodule', { productNumber: 'P1', name: 'M', licensingModel: 'Floating', maxCheckoutValidity: '60', active: 'true' }, 'ProductModule'],
    ['productModule', 'get', 'searches.find_product_module', { number: 'M1' }, 'GET', 'productmodule/M1', {}, 'ProductModule'],
    ['productModule', 'list', 'searches.find_product_modules', { productNumber: 'P1' }, 'GET', 'productmodule', paged('productNumber=P1'), 'ProductModule'],
    ['productModule', 'update', 'creates.update_product_module', { number: 'M1', yellowThreshold: 5 }, 'POST', 'productmodule/M1', { yellowThreshold: '5' }, 'ProductModule'],
    ['productModule', 'delete', 'creates.delete_product_module', { number: 'M1' }, 'DELETE', 'productmodule/M1', { forceCascade: 'false' }],
    ['productModule', 'renderPricingTable', 'searches.find_pricing_table', { number: 'M1' }, 'GET', 'licensingmodel/PricingTable/render', { productModuleNumber: 'M1' }, '<div class="nlic-pricing-table"></div>'],

    ['licenseTemplate', 'create', 'creates.create_license_template', { productModuleNumber: 'M1', name: 'T', licenseType: 'FEATURE', price: '0', currency: 'EUR' },
        'POST', 'licensetemplate', { productModuleNumber: 'M1', name: 'T', licenseType: 'FEATURE', price: '0', currency: 'EUR', active: 'true' }, 'LicenseTemplate'],
    ['licenseTemplate', 'get', 'searches.find_license_template', { number: 'E1' }, 'GET', 'licensetemplate/E1', {}, 'LicenseTemplate'],
    ['licenseTemplate', 'list', 'searches.find_license_templates', { sortorder: 'name', sortdirection: 'DESC' },
        'GET', 'licensetemplate', paged('sortorder=name;sortdirection=DESC'), 'LicenseTemplate'],
    ['licenseTemplate', 'update', 'creates.update_license_template', { number: 'E1', hidden: true }, 'POST', 'licensetemplate/E1', { hidden: 'true' }, 'LicenseTemplate'],
    ['licenseTemplate', 'delete', 'creates.delete_license_template', { number: 'E1' }, 'DELETE', 'licensetemplate/E1', { forceCascade: 'false' }],

    ['licensee', 'create', 'creates.create_licensee', { productNumber: 'P1', aliases: 'a,b', markedForTransfer: 'yes', customProperties: { crm: '9' } },
        'POST', 'licensee', { productNumber: 'P1', aliases: 'a,b', markedForTransfer: 'true', crm: '9' }, 'Licensee'],
    ['licensee', 'get', 'searches.find_licensee', { number: 'C1' }, 'GET', 'licensee/C1', {}, 'Licensee'],
    ['licensee', 'list', 'searches.find_licensees', { productNumber: 'P1' }, 'GET', 'licensee', paged('productNumber=P1'), 'Licensee'],
    ['licensee', 'update', 'creates.update_licensee', { number: 'C1', name: 'New', country: 'DE' }, 'POST', 'licensee/C1', { name: 'New', country: 'DE' }, 'Licensee'],
    ['licensee', 'delete', 'creates.delete_licensee', { number: 'C1', forceCascade: false }, 'DELETE', 'licensee/C1', { forceCascade: 'false' }],
    ['licensee', 'activate', 'creates.activate_licensee', { number: 'C1' }, 'POST', 'licensee/C1', { active: 'true' }, 'Licensee'],
    ['licensee', 'deactivate', 'creates.deactivate_licensee', { number: 'C1' }, 'POST', 'licensee/C1', { active: 'false' }, 'Licensee'],
    ['licensee', 'transfer', 'creates.transfer_licenses', { number: 'C1', sourceLicenseeNumber: 'C2' }, 'POST', 'licensee/C1/transfer', { sourceLicenseeNumber: 'C2' }],
    ['licensee', 'validate', 'creates.validate_licensee', {
        number: 'C1',
        licenseeName: 'Ann',
        forOfflineUse: true,
        customProperties: { os: 'linux' },
        moduleParameters: [{ productModuleNumber: 'M1', sessionId: 's1', action: 'checkOut' }, { productModuleNumber: 'M2', nodeSecret: 'n' }, {}],
    }, 'POST', 'licensee/C1/validate', {
        licenseeName: 'Ann', forOfflineUse: 'true', os: 'linux',
        productModuleNumber0: 'M1', sessionId0: 's1', action0: 'checkOut', productModuleNumber1: 'M2', nodeSecret1: 'n',
    }, 'ProductModuleValidation'],

    ['license', 'create', 'creates.create_license', { licenseeNumber: 'C1', licenseTemplateNumber: 'E1', active: true, transactionNumber: 'R1' },
        'POST', 'license', { licenseeNumber: 'C1', licenseTemplateNumber: 'E1', active: 'true', transactionNumber: 'R1' }, 'License'],
    ['license', 'get', 'searches.find_license', { number: 'L1' }, 'GET', 'license/L1', {}, 'License'],
    ['license', 'list', 'searches.find_licenses', { licenseeNumber: 'C1' }, 'GET', 'license', paged('licenseeNumber=C1'), 'License'],
    ['license', 'update', 'creates.update_license', { number: 'L1', parentfeature: 'L0', usedQuantity: 3 }, 'POST', 'license/L1', { parentFeature: 'L0', usedQuantity: '3' }, 'License'],
    ['license', 'delete', 'creates.delete_license', { number: 'L1' }, 'DELETE', 'license/L1', { forceCascade: 'false' }],
    ['license', 'activate', 'creates.activate_license', { number: 'L1' }, 'POST', 'license/L1', { active: 'true' }, 'License'],
    ['license', 'deactivate', 'creates.deactivate_license', { number: 'L1' }, 'POST', 'license/L1', { active: 'false' }, 'License'],

    ['bundle', 'create', 'creates.create_bundle', { name: 'B', licenseTemplateNumbers: ['E1', 'E2'] },
        'POST', 'bundle', { name: 'B', licenseTemplateNumbers: 'E1,E2', active: 'true' }, 'Bundle'],
    ['bundle', 'get', 'searches.find_bundle', { number: 'B1' }, 'GET', 'bundle/B1', {}, 'Bundle'],
    ['bundle', 'list', 'searches.find_bundles', {}, 'GET', 'bundle', paged(), 'Bundle'],
    ['bundle', 'update', 'creates.update_bundle', { number: 'B1', description: 'd' }, 'POST', 'bundle/B1', { description: 'd' }, 'Bundle'],
    ['bundle', 'delete', 'creates.delete_bundle', { number: 'B1' }, 'DELETE', 'bundle/B1', {}],
    ['bundle', 'obtain', 'creates.obtain_bundle', { number: 'B1', licenseeNumber: 'C1' }, 'POST', 'bundle/B1/obtain', { licenseeNumber: 'C1' }, 'License'],

    ['token', 'create', 'creates.create_token', { tokenType: 'SHOP', licenseeNumber: 'C1', successURL: 'https://example.com/ok' },
        'POST', 'token', { tokenType: 'SHOP', licenseeNumber: 'C1', successURL: 'https://example.com/ok' }, 'Token'],
    ['token', 'get', 'searches.find_token', { number: 'K1' }, 'GET', 'token/K1', {}, 'Token'],
    ['token', 'list', 'searches.find_tokens', { tokenType: 'SHOP' }, 'GET', 'token', paged('tokenType=SHOP'), 'Token'],
    ['token', 'delete', 'creates.delete_token', { number: 'K1' }, 'DELETE', 'token/K1', {}],

    ['transaction', 'create', 'creates.create_transaction', { status: 'CANCELLED', source: 'SHOP', grandTotal: '10', currency: 'EUR' },
        'POST', 'transaction', { status: 'CANCELLED', source: 'SHOP', grandTotal: '10', currency: 'EUR', active: 'true' }, 'Transaction'],
    ['transaction', 'get', 'searches.find_transaction', { number: 'R1' }, 'GET', 'transaction/R1', {}, 'Transaction'],
    ['transaction', 'list', 'searches.find_transactions', { licenseeNumber: 'C1', shopOnly: 'yes' },
        'GET', 'transaction', paged('licenseeNumber=C1;shopOnly=true'), 'Transaction'],
    ['transaction', 'update', 'creates.update_transaction', { number: 'R1', status: 'CLOSED' },
        'POST', 'transaction/R1', { status: 'CLOSED' }, 'Transaction'],
    ['transaction', 'sendOrderConfirmation', 'creates.send_order_confirmation', { number: 'R1' }, 'GET', 'transaction/R1/sendorderconfirmation', {}],

    ['notification', 'create', 'creates.create_notification', { name: 'N', events: ['LICENSE_CREATED', 'LICENSEE_CREATED'], endpoint: 'https://example.com/h' },
        'POST', 'notification', { name: 'N', events: 'LICENSE_CREATED,LICENSEE_CREATED', endpoint: 'https://example.com/h', protocol: 'WEBHOOK', active: 'true' }, 'Notification'],
    ['notification', 'get', 'searches.find_notification', { number: 'N1' }, 'GET', 'notification/N1', {}, 'Notification'],
    ['notification', 'list', 'searches.find_notifications', {}, 'GET', 'notification', paged(), 'Notification'],
    ['notification', 'update', 'creates.update_notification', { number: 'N1', active: false }, 'POST', 'notification/N1', { active: 'false' }, 'Notification'],
    ['notification', 'delete', 'creates.delete_notification', { number: 'N1' }, 'DELETE', 'notification/N1', {}],

    ['paymentMethod', 'get', 'searches.find_payment_method', { number: 'STRIPE' }, 'GET', 'paymentmethod/STRIPE', {}, 'PaymentMethod'],
    ['paymentMethod', 'list', 'searches.find_payment_methods', {}, 'GET', 'paymentmethod', paged(), 'PaymentMethod'],
    ['paymentMethod', 'update', 'creates.update_payment_method', { number: 'PAYPAL', active: true, paypalSubject: 'a@example.com' },
        'POST', 'paymentmethod/PAYPAL', { active: 'true', 'paypal.subject': 'a@example.com' }, 'PaymentMethod'],

    ['report', 'get', 'searches.find_report', { reportName: 'requests-day', reportFilters: { unit: 'month' } },
        'GET', 'reporting/requests-day', { filter: 'unit=month' }, 'Chart'],

    ['utility', 'listCountries', 'searches.find_countries', {}, 'GET', 'utility/countries', {}, 'Country'],
    ['utility', 'listCurrencies', 'searches.find_currencies', {}, 'GET', 'utility/currencies', {}, 'Currency'],
    ['utility', 'listLicenseTypes', 'searches.find_license_types', {}, 'GET', 'utility/licenseTypes', {}, 'LicenseType'],
    ['utility', 'listLicensingModels', 'searches.find_licensing_models', {}, 'GET', 'utility/licensingModels', {}, 'LicensingModelProperties'],
];

const answerFor = (method, reply) => {
    if (method === 'DELETE' || reply === undefined) return { status: 204 };
    if (reply.startsWith('<')) return { reply, headers: { 'content-type': 'text/html' } };
    return { reply: page([item(reply)]) };
};

describe('parity with the n8n node', () => {
    const visible = (group) => Object.values(App[group]).filter((step) => !step.display.hidden).map((step) => `${group}.${step.key}`);

    it('has one visible step for each of the 61 operations, and no other', () => {
        assert.equal(OPERATIONS.length, 61);
        assert.deepEqual([...visible('searches'), ...visible('creates')].sort(), OPERATIONS.map((row) => row[2]).sort());
    });

    it('triggers on the four NetLicensing events by webhook only', () => {
        const triggers = Object.values(App.triggers).filter((trigger) => !trigger.display.hidden);
        assert.deepEqual(triggers.map((t) => t.key).sort(), ['license_created', 'licensee_created', 'transaction_processed', 'warning_level_changed']);
        for (const { key, operation } of triggers) assert.equal(operation.type, 'hook', key);
    });
});

describe('each operation sends its request', () => {
    for (const [resource, operation, step, input, method, path, params, reply] of OPERATIONS) {
        it(`${resource} ${operation} (${step})`, async () => {
            const { sent, result } = await run(step, input, answerFor(method, reply));
            assert.equal(sent.length, 1);
            const [request] = sent;
            assert.deepEqual([request.method, request.path], [method, path]);
            assert.deepEqual(method === 'POST' ? request.form : request.query, params);
            const records = [result].flat();
            assert.ok(records.length > 0 && records[0].id, 'returns a record with an id');
            const declared = new Set(App[step.split('.')[0]][step.split('.')[1]].operation.outputFields.map((f) => f.key.split('[]')[0].split('__')[0]));
            for (const name of Object.keys(App[step.split('.')[0]][step.split('.')[1]].operation.sample)) {
                assert.ok(declared.has(name), `sample key ${name}`);
                assert.ok(name in records[0] || reply === 'ProductModuleValidation', `result lacks ${name}`);
            }
        });
    }
});

describe('lists', () => {
    const products = (from, count, totalpages) => page(Array.from({ length: count }, (unused, i) => item('Product', { number: `P${from + i}` })), totalpages);

    it('returns one record holding the results', async () => {
        const { result } = await run('searches.find_products', {}, { reply: products(0, 2, 1) });
        assert.equal(result.length, 1);
        assert.deepEqual([result[0].count, result[0].results.map((r) => r.number)], [2, ['P0', 'P1']]);
    });

    it('finds nothing as an empty list', async () => {
        assert.deepEqual((await run('searches.find_products', {}, { reply: page([]) })).result, []);
    });

    it('reads only as many pages as the limit needs, 100 entries by default', async () => {
        const { sent, result } = await run('searches.find_products', {}, { reply: products(0, 100, 5) });
        assert.equal(sent.length, 1);
        assert.equal(result[0].count, 100);
    });

    it('reads more pages for a higher limit, and cuts to it', async () => {
        const { sent, result } = await run('searches.find_products', { limit: 150 }, { reply: products(0, 100, 5) });
        assert.deepEqual(sent.map((r) => r.query.filter), ['page=0;items=100', 'page=1;items=100']);
        assert.equal(result[0].count, 150);
    });

    it('keeps a ";" from widening a filter', async () => {
        const reply = page([]);
        await assert.rejects(run('searches.find_licenses', { licenseeNumber: 'C1;licenseeNumber=C2' }, { reply }), /must not contain/);
    });
});

describe('results', () => {
    it('give each field the declared type, and keep text as sent', async () => {
        const reply = page([item('Bundle', { number: '007', active: 'false', price: '9.50', name: '1', licenseTemplateNumbers: 'E1,E2', tag: 'true' })]);
        const [bundle] = (await run('searches.find_bundle', { number: '007' }, { reply })).result;
        assert.deepEqual(
            [bundle.id, bundle.active, bundle.price, bundle.name, bundle.licenseTemplateNumbers, bundle.tag, bundle.description],
            ['007', false, 9.5, '1', 'E1,E2', 'true', null],
        );
    });

    it('rename the dates of a transaction and give them a time zone', async () => {
        const reply = page([item('Transaction', { number: 'R1', datecreated: '2026-01-02 03:04:05.000', dateclosed: '2026-01-02T03:04:05.000Z' })]);
        const [transaction] = (await run('searches.find_transaction', { number: 'R1' }, { reply })).result;
        assert.deepEqual([transaction.dateCreated, transaction.dateClosed], ['2026-01-02T03:04:05.000Z', '2026-01-02T03:04:05.000Z']);
    });

    it('list the discounts of a product', async () => {
        const list = [{ name: 'discount', list: [], property: [{ name: 'totalPrice', value: '100.00' }, { name: 'currency', value: 'EUR' }] }];
        const reply = page([item('Product', { number: 'P1' }, list)]);
        const [product] = (await run('searches.find_product', { number: 'P1' }, { reply })).result;
        assert.deepEqual(product.discounts, [{ totalPrice: 100, currency: 'EUR' }]);
    });

    it('return the licenses a bundle gave', async () => {
        const reply = page([item('License', { number: 'L1' }), item('License', { number: 'L2' })]);
        const { result } = await run('creates.obtain_bundle', { number: 'B1', licenseeNumber: 'C1' }, { reply });
        assert.deepEqual([result.id, result.count, result.licenses.map((l) => l.number)], ['B1', 2, ['L1', 'L2']]);
    });

    it('name the series of a report, with each data text as sent', async () => {
        const chart = {
            type: 'Chart',
            property: [],
            list: [
                { name: 'Properties', property: [{ name: 'unit', value: 'month' }, { name: 'start', value: '1767225600000' }], list: [] },
                { name: 'Requests', property: [{ name: 'data', value: '[[1,2]]' }], list: [] },
                { property: [{ name: 'data', value: 'plain' }], list: [] },
            ],
        };
        const [report] = (await run('searches.find_report', { reportName: 'requests-day' }, { reply: page([chart]) })).result;
        assert.deepEqual(report, {
            id: 'requests-day',
            report: 'requests-day',
            properties: { unit: 'month', start: 1767225600000 },
            series: [{ name: 'Requests', data: '[[1,2]]' }, { name: 'data', data: 'plain' }],
        });
        assert.deepEqual((await run('searches.find_report', { reportName: 'requests-day' }, { reply: page([]) })).result, []);
    });

    it('read a list of a chart that has no properties as a series without data', async () => {
        const chart = { type: 'Chart', property: [], list: [{ name: 'Requests', list: [] }] };
        const [report] = (await run('searches.find_report', { reportName: 'requests-day' }, { reply: page([chart]) })).result;
        assert.deepEqual(report.series, [{ name: 'Requests', data: undefined }]);
    });

    it('say what was deleted', async () => {
        const { result } = await run('creates.delete_bundle', { number: 'B1' }, { status: 204 });
        assert.deepEqual(result, { id: 'B1', number: 'B1', deleted: true });
    });
});

describe('secrets in webhook addresses', () => {
    const notification = (name, endpoint) => page([item('Notification', { number: 'N1', name, endpoint })]);
    const endpointOf = async (name, endpoint) => (await run('searches.find_notification', { number: 'N1' }, { reply: notification(name, endpoint) })).result[0].endpoint;

    it('hides the address of a webhook that Zapier registered', async () => {
        assert.equal(await endpointOf('Zapier LICENSE_CREATED', 'https://hooks.zapier.com/hooks/standard/1/abc/'), 'https://hooks.zapier.com/***');
        assert.equal(await endpointOf('renamed', 'https://hooks.zapier.com/hooks/standard/1/abc/'), 'https://hooks.zapier.com/***');
        assert.equal(await endpointOf('n8n 1', 'https://example.com/w?secret=abc&x=1'), 'https://example.com/w?secret=***&x=1');
        assert.equal(await endpointOf('mine', 'https://example.com/h?secret=abc'), 'https://example.com/h?secret=abc');
    });

    it('does not write a hidden address back', async () => {
        for (const endpoint of ['https://hooks.zapier.com/***', 'https://example.com/w?secret=***']) {
            await assert.rejects(run('creates.update_notification', { number: 'N1', endpoint }), /\*\*\*/);
        }
    });
});

describe('numbers from untrusted input', () => {
    it('cannot reach another endpoint from any step', async () => {
        for (const [, , step, input, , path] of OPERATIONS) {
            if (!input.number) continue;
            await assert.rejects(run(step, { ...input, number: '../token/T1' }), /cannot be used/, `${step} ${path}`);
        }
        await assert.rejects(run('searches.find_promo_discount', { number: 'P1', promoCode: '../../x' }), /cannot be used/);
        await assert.rejects(run('searches.find_report', { reportName: '../token' }), /cannot be used/);
    });
});

describe('pricing table', () => {
    it('asks for HTML', async () => {
        const { sent, result } = await run('searches.find_pricing_table', { number: 'M1' }, answerFor('GET', '<div class="nlic-pricing-table"></div>'));
        assert.equal(sent[0].accept, 'text/html');
        assert.deepEqual(result, [{ id: 'M1', productModuleNumber: 'M1', html: '<div class="nlic-pricing-table"></div>' }]);
    });

    it('refuses a page that is not the table', async () => {
        await assert.rejects(run('searches.find_pricing_table', { number: 'M1' }, answerFor('GET', '<html>Sign in</html>')), /not a pricing table/);
    });

    it('finds nothing for a module without one, and reports a rejected key', async () => {
        const reply = '<html><body><h1>Product Module has wrong Licensing Model.</h1></body></html>';
        const { result } = await run('searches.find_pricing_table', { number: 'M1' }, { status: 400, reply });
        assert.deepEqual(result, []);
        await assert.rejects(run('searches.find_pricing_table', { number: 'M1' }, { status: 401, reply: '' }), /rejected the API Key/);
    });
});

describe('dropdowns', () => {
    const dropdown = (key, type, values) => run(`triggers.${key}`, {}, { reply: page([item(type, values)]) });

    for (const [key, path, type] of [
        ['product_module_list', 'productmodule', 'ProductModule'],
        ['bundle_list', 'bundle', 'Bundle'],
        ['transaction_list', 'transaction', 'Transaction'],
        ['notification_list', 'notification', 'Notification'],
        ['payment_method_list', 'paymentmethod', 'PaymentMethod'],
    ]) {
        it(`${key} is hidden and lists ${path} a page at a time`, async () => {
            assert.equal(App.triggers[key].display.hidden, true);
            const { sent, result } = await dropdown(key, type, { number: 'N1', name: 'Ann' });
            assert.deepEqual([sent[0].path, sent[0].query.filter], [path, 'page=0;items=100']);
            assert.equal(result[0].id, 'N1');
            assert.ok(result[0].label);
        });
    }

    it('lists the licensing models by name', async () => {
        const { result } = await dropdown('licensing_model_list', 'LicensingModelProperties', { name: 'Rental' });
        assert.deepEqual(result, [{ id: 'Rental', name: 'Rental', label: 'Rental' }]);
    });

    it('asks for the tokens of each type but API Key, so that keys cannot fill a page', async () => {
        const asked = [];
        const api = nock('https://go.netlicensing.io');
        const answers = { SHOP: ['S-B', 'S-A'], ACTION: [], DEFAULT: ['D-1'] };
        // nock 15 passes a Request to the reply function.
        api.get('/core/v2/rest/token').query(true).times(3).reply((request) => {
            const filter = new URL(request.url).searchParams.get('filter');
            asked.push(filter);
            const type = /tokenType=(\w+)/.exec(filter)?.[1];
            return [200, page((answers[type] || []).map((number) => item('Token', { number, tokenType: type })))];
        });
        const result = await appTester(App.triggers.token_list.operation.perform, { authData, inputData: {}, meta: { page: 0 } });
        assert.deepEqual(asked.sort(), ['tokenType=ACTION;page=0;items=100', 'tokenType=DEFAULT;page=0;items=100', 'tokenType=SHOP;page=0;items=100']);
        assert.deepEqual(result.map((record) => record.id), ['D-1', 'S-A', 'S-B']);
    });

    it('leaves API Key tokens out of the token list, because their number is the key', async () => {
        const key = '00367dc5-fa88-4194-8aee-118bc7465e58';
        const { result } = await dropdown('token_list', 'Token', { number: key, tokenType: 'APIKEY', apiKeyRole: 'ROLE_APIKEY_ADMIN' });
        assert.deepEqual(result, []);
    });
});

describe('the email of a licensee', () => {
    it('is stored without the spaces around it, whether it is created or updated', async () => {
        for (const [step, inputData] of [
            ['creates.create_licensee', { productNumber: 'P1', email: ' a@b.example ' }],
            ['creates.update_licensee', { number: 'C1', email: ' a@b.example ' }],
        ]) {
            const { sent } = await run(step, inputData, { reply: page([item('Licensee')]) });
            assert.equal(sent[0].form.email, 'a@b.example', step);
        }
    });
});

describe('trigger on a processed payment transaction', () => {
    const { operation } = App.triggers.transaction_processed;
    const cleanedRequest = { entities: { Event: [{ name: 'PAYMENT_TRANSACTION_PROCESSED' }], Transaction: [{ number: 'R1' }] } };

    it('registers for the event and reads the transaction', async () => {
        nock('https://go.netlicensing.io').post(/notification$/, (body) => new URLSearchParams(body).get('events') === 'PAYMENT_TRANSACTION_PROCESSED')
            .reply(200, page([item('Notification')]));
        assert.deepEqual(await appTester(operation.performSubscribe, { authData, targetUrl: 'https://hooks.zapier.com/x' }), { number: 'N1' });
        nock('https://go.netlicensing.io').get(/transaction\/R1$/).reply(200, page([item('Transaction', { number: 'R1', status: 'CLOSED' })]));
        const [transaction] = await appTester(operation.perform, { authData, cleanedRequest });
        assert.deepEqual([transaction.id, transaction.status], ['R1', 'CLOSED']);
    });
});

describe('trigger on a changed warning level', () => {
    const { operation } = App.triggers.warning_level_changed;
    const cleanedRequest = {
        entities: {
            Event: [{ name: 'WARNING_LEVEL_CHANGED' }],
            Licensee: [{ number: 'C1' }],
            ProductModuleValidation: [{ productModuleNumber: '007', valid: 'false', warningLevel: 'RED' }],
        },
    };

    it('reads the licensee and adds the modules of the event', async () => {
        nock('https://go.netlicensing.io').get(/licensee\/C1$/).reply(200, page([item('Licensee', { number: 'C1' })]));
        const [licensee] = await appTester(operation.perform, { authData, cleanedRequest });
        assert.match(licensee.id, /^C1-/);
        assert.equal(licensee.number, 'C1');
        assert.deepEqual(licensee.modules, [{ productModuleNumber: '007', valid: false, warningLevel: 'RED' }]);
    });

    it('tells each change of the same licensee apart', async () => {
        const ids = [];
        for (const timestamp of ['2026-01-01T00:00:00Z', '2026-02-01T00:00:00Z']) {
            nock('https://go.netlicensing.io').get(/licensee\/C1$/).reply(200, page([item('Licensee', { number: 'C1' })]));
            const [licensee] = await appTester(operation.perform, { authData, cleanedRequest: { ...cleanedRequest, timestamp } });
            ids.push(licensee.id);
        }
        assert.notEqual(ids[0], ids[1]);
    });

    it('returns nothing for another event or an unknown licensee', async () => {
        const other = { entities: { Event: [{ name: 'LICENSE_CREATED' }], Licensee: [{ number: 'C1' }] } };
        assert.deepEqual(await appTester(operation.perform, { authData, cleanedRequest: other }), []);
        nock('https://go.netlicensing.io').get(/licensee\/C1$/)
            .reply(400, { infos: { info: [{ id: 'NotFoundException', type: 'ERROR', value: 'gone' }] } });
        const withoutModules = { entities: { Licensee: [{ number: 'C1' }] } };
        assert.deepEqual(await appTester(operation.perform, { authData, cleanedRequest: withoutModules }), []);
    });

    it('lists licensees as samples', async () => {
        nock('https://go.netlicensing.io').get(/licensee/).reply(200, page([item('Licensee', { number: 'C1' })]));
        const [licensee] = await appTester(operation.performList, { authData });
        assert.deepEqual([licensee.number, licensee.modules], ['C1', []]);
    });
});

describe('errors the API reports in a successful answer', () => {
    it('are shown to the user', async () => {
        const reply = { infos: { info: [{ id: 'IllegalOperationException', type: 'ERROR', value: 'Not possible.' }] } };
        await assert.rejects(run('searches.find_bundle', { number: 'B1' }, { reply }), /Not possible/);
    });
});

describe('input NetLicensing cannot use', () => {
    it('is a module row without a module number, or with two quantities', async () => {
        const validate = (row) => run('creates.validate_licensee', { number: 'C1', moduleParameters: [row] });
        await assert.rejects(validate({ sessionId: 's1' }), /Module Number for each row/);
        await assert.rejects(validate({ productModuleNumber: 'M1', usedQuantity: 1, reserveQuantity: 2 }), /not both/);
    });

    it('is a Limit that is not a whole number from 1 to 1000', async () => {
        for (const limit of [-1, 1.5, 1001, 'ten']) {
            await assert.rejects(run('searches.find_products', { limit }), /Set the Limit/, String(limit));
        }
    });

    it('is an update that changes nothing', async () => {
        await assert.rejects(run('creates.update_product', { number: 'P1' }), /at least one field/);
    });
});

describe('optional parts of a request', () => {
    it('are sent when filled in', async () => {
        const obtain = await run('creates.obtain_bundle', { number: 'B1', licenseeNumber: 'C1', transactionNumber: 'R1' }, answerFor('POST', 'License'));
        assert.deepEqual(obtain.sent[0].form, { licenseeNumber: 'C1', transactionNumber: 'R1' });
        const promo = await run('searches.find_promo_discount', { number: 'P1', promoCode: 'SPRING', cartTotal: '49.90' }, answerFor('POST', 'LicenseTemplate'));
        assert.deepEqual(promo.sent[0].form, { cartTotal: '49.90' });
        const plain = await run('searches.find_promo_discount', { number: 'P1', promoCode: 'SPRING' }, answerFor('POST', 'LicenseTemplate'));
        assert.deepEqual(plain.sent[0].form, {});
    });
});

describe('unusual answers', () => {
    it('without entities are no result', async () => {
        const reply = { infos: { info: [] } };
        assert.deepEqual((await run('searches.find_product', { number: 'P1' }, { reply })).result, []);
        assert.deepEqual((await run('searches.find_products', {}, { reply })).result, []);
    });

    it('keep a value that does not fit its type, and hold null for an empty one', async () => {
        const reply = page([item('LicenseTemplate', { number: 'E1', price: '', quantity: 'many' })]);
        const [record] = (await run('searches.find_license_template', { number: 'E1' }, { reply })).result;
        assert.deepEqual([record.price, record.quantity], [null, 'many']);
    });

    it('may hold an entity or a list with nothing in it', async () => {
        const bare = page([{ type: 'Product' }]);
        assert.equal((await run('searches.find_product', { number: 'P1' }, { reply: bare })).result.length, 1);
        const emptyEntry = page([item('Product', { number: 'P1' }, [{ name: 'discount' }])]);
        assert.deepEqual((await run('searches.find_product', { number: 'P1' }, { reply: emptyEntry })).result[0].discounts, [{}]);
        const chart = page([{ type: 'Chart' }]);
        assert.deepEqual((await run('searches.find_report', { reportName: 'requests-day' }, { reply: chart })).result[0].series, []);
    });
});

describe('fields renamed for Zapier', () => {
    it('send the API Key role of a new token under its API name', async () => {
        const { sent } = await run('creates.create_token', { tokenType: 'APIKEY', role: 'ROLE_APIKEY_ADMIN' }, answerFor('POST', 'Token'));
        assert.deepEqual(sent[0].form, { tokenType: 'APIKEY', apiKeyRole: 'ROLE_APIKEY_ADMIN' });
    });
});

// Zapier wants a search field on every search (D009).
describe('reference lists', () => {
    const answer = {
        reply: page([item('Country', { code: 'DE', name: 'Germany', isEu: 'true' }), item('Country', { code: 'CH', name: 'Switzerland', isEu: 'false' })]),
    };
    const codes = async (inputData) => ((await run('searches.find_countries', inputData, answer)).result[0]?.results || []).map((r) => r.code);

    it('can be narrowed to a code or name, whatever its case', async () => {
        assert.deepEqual(await codes({}), ['DE', 'CH']);
        assert.deepEqual(await codes({ match: ' de ' }), ['DE']);
        assert.deepEqual(await codes({ match: 'switzerland' }), ['CH']);
        assert.deepEqual(await codes({ match: 'Atlantis' }), []);
    });

    it('match a list that has names only', async () => {
        const reply = page([item('Currency', { name: 'EUR' }), item('Currency', { name: 'USD' })]);
        const [found] = (await run('searches.find_currencies', { match: 'usd' }, { reply })).result;
        assert.deepEqual(found.results.map((currency) => currency.name), ['USD']);
    });

    it('all offer that field', () => {
        for (const key of ['find_countries', 'find_currencies', 'find_license_types', 'find_licensing_models']) {
            assert.deepEqual(App.searches[key].operation.inputFields.map((f) => f.key), ['match'], key);
        }
    });
});


// Zaps of released versions map these: what netlicensing-client made of a
// validation, with the number and name of a module as sent.
describe('a validated module', () => {
    it('keeps its nested lists, and reads values as released versions did', async () => {
        const feature = (name, values) => ({ name, property: Object.entries(values).map(([key, value]) => ({ name: key, value })), list: [] });
        const module = item('ProductModuleValidation', {
            productModuleNumber: '007', productModuleName: '2', valid: 'true', quota: 'null', data: '{"a":1}', broken: '{x}', count: '5', empty: '',
        }, [feature('F1', { featureName: '01', valid: 'true' }), feature('F1', { valid: 'false' })]);
        const { result } = await run('creates.validate_licensee', { number: 'C1' }, { reply: page([module]) });
        assert.deepEqual(result.modules, [{
            productModuleNumber: '007',
            productModuleName: '2',
            valid: true,
            quota: null,
            data: { a: 1 },
            broken: '{x}',
            count: 5,
            empty: '',
            F1: [{ featureName: 1, valid: true }, { valid: false }],
        }]);
    });
});

describe('lists inside an answer', () => {
    it('keep the numbers of a transaction\'s licenses as text', async () => {
        const join = { name: 'licenseTransactionJoin', property: [{ name: 'licenseNumber', value: '007' }, { name: 'count', value: '2' }], list: [] };
        const reply = page([item('Transaction', { number: 'R1' }, [join])]);
        const [record] = (await run('searches.find_transaction', { number: 'R1' }, { reply })).result;
        assert.deepEqual(record.licenseTransactionJoin, [{ licenseNumber: '007', count: 2 }]);
    });

    it('may be empty in a validated module', async () => {
        const bare = { type: 'ProductModuleValidation', list: [{ name: 'F1' }] };
        const { result } = await run('creates.validate_licensee', { number: 'C1' }, { reply: page([bare, { type: 'ProductModuleValidation' }]) });
        assert.deepEqual(result.modules, [{ F1: [{}] }, {}]);
    });
});
