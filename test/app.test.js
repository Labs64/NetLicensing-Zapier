const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { default: nock } = require('nock');
const zapier = require('zapier-platform-core');
const App = require('../index');
const { call } = require('../lib/netlicensing');

const appTester = zapier.createAppTester(App);
const BASE = '/core/v2/rest';
const authData = { apiKey: 'test-key' };

nock.disableNetConnect();

const item = (type, values) => ({
    type,
    list: [],
    property: Object.entries(values).map(([name, value]) => ({ name, value: String(value) })),
});
const page = (items, pagenumber = 0, totalpages = 1) => ({
    infos: { info: [] },
    items: {
        item: items, pagenumber: String(pagenumber), totalpages: String(totalpages), itemsnumber: String(items.length), totalitems: String(items.length),
    },
});
const failure = (id, value) => ({ infos: { info: [{ id, value, type: 'ERROR' }] }, items: null });
const api = () => nock('https://go.netlicensing.io')
    .matchHeader('authorization', `Basic ${Buffer.from('apiKey:test-key').toString('base64')}`);
const run = (operation, inputData = {}) => appTester(operation.perform, { authData, inputData });
const form = (body) => Object.fromEntries(new URLSearchParams(body));

afterEach(() => {
    const pending = nock.pendingMocks();
    nock.cleanAll();
    assert.deepEqual(pending, []);
});

describe('keys stored in users\' Zaps', () => {
    it('keeps the keys of the published version', () => {
        const published = {
            triggers: ['new_product', 'new_licensee', 'licensee_created', 'license_created', 'license_template', 'license'],
            searches: ['find_product', 'find_licensee'],
            searchOrCreates: ['find_product', 'find_licensee'],
            creates: ['create_product', 'create_licensee', 'create_license', 'validate_licensee', 'set_licensee_active', 'set_license_active'],
        };
        for (const [group, keys] of Object.entries(published)) {
            for (const key of keys) assert.ok(key in App[group], `${group}.${key}`);
        }
    });
});

describe('authentication', () => {
    it('accepts a valid API Key', async () => {
        api().get(`${BASE}/product`).query({ filter: 'page=0;items=1' }).reply(200, page([]));
        api().get(`${BASE}/token`).query({ filter: 'page=0;items=1' }).reply(200, page([item('Token', { number: 'SECRET-KEY', vendorNumber: 'V1' })]));
        const result = await appTester(App.authentication.test, { authData });
        assert.deepEqual(result, { connected: true, account: 'V1' });
        assert.ok(!JSON.stringify(result).includes('SECRET-KEY'));
    });

    it('labels the connection with the vendor, never with the API Key', () => {
        assert.equal(App.authentication.connectionLabel, 'NetLicensing {{bundle.inputData.account}}');
    });

    it('still connects a key that may not list tokens', async () => {
        api().get(`${BASE}/product`).query({ filter: 'page=0;items=1' }).reply(200, page([]));
        api().get(`${BASE}/token`).query(true).reply(403, '');
        assert.deepEqual(await appTester(App.authentication.test, { authData }), { connected: true, account: 'API Key' });
    });

    it('names a key with no token the same way', async () => {
        api().get(`${BASE}/product`).query(true).reply(200, page([]));
        api().get(`${BASE}/token`).query(true).reply(200, page([]));
        assert.equal((await appTester(App.authentication.test, { authData })).account, 'API Key');
    });

    it('reports a failing token list', async () => {
        api().get(`${BASE}/product`).query(true).reply(200, page([]));
        api().get(`${BASE}/token`).query(true).reply(500, '');
        await assert.rejects(appTester(App.authentication.test, { authData }), /500/);
    });

    it('rejects a wrong API Key', async () => {
        api().get(`${BASE}/product`).query({ filter: 'page=0;items=1' }).reply(401, '');
        await assert.rejects(appTester(App.authentication.test, { authData }), /rejected the API Key/);
    });
});

describe('triggers', () => {
    for (const [key, path, type] of [['new_product', 'product', 'Product'], ['new_licensee', 'licensee', 'Licensee']]) {
        it(`${key} reads every page`, async () => {
            for (const [number, index] of [['A', 0], ['B', 1]]) {
                api().get(`${BASE}/${path}`).query({ filter: `page=${index};items=100` })
                    .reply(200, page([item(type, { number, active: true })], index, 2));
            }
            const results = await run(App.triggers[key].operation);
            assert.deepEqual(results.map((r) => [r.id, r.active]), [['A', true], ['B', true]]);
        });
    }

    it('returns nothing for an empty account', async () => {
        api().get(`${BASE}/product`).query(true).reply(200, page([]));
        assert.deepEqual(await run(App.triggers.new_product.operation), []);
    });
});

describe('searches', () => {
    it('returns the entity found', async () => {
        api().get(`${BASE}/licensee/C1`).reply(200, page([item('Licensee', { number: 'C1' })]));
        assert.equal((await run(App.searches.find_licensee.operation, { number: 'C1' }))[0].id, 'C1');
    });

    it('returns nothing for an unknown number', async () => {
        api().get(`${BASE}/product/NOPE`).reply(400, failure('NotFoundException', 'Requested product does not exist.'));
        assert.deepEqual(await run(App.searches.find_product.operation, { number: 'NOPE' }), []);
    });
});

describe('search without a number', () => {
    it('says what is missing and sends nothing', async () => {
        await assert.rejects(run(App.searches.find_product.operation, {}), /Number/);
    });
});

describe('creates', () => {
    const expect = (path, type, expected) => api()
        .post(`${BASE}/${path}`, (body) => {
            assert.deepEqual(typeof body === 'string' ? form(body) : { ...body }, expected);
            return true;
        })
        .reply(200, page([item(type, { number: 'N1' })]));

    it('create_product sends only filled fields', async () => {
        expect('product', 'Product', { name: 'P', version: '1.0', active: 'false' });
        const result = await run(App.creates.create_product.operation, {
            name: 'P', version: '1.0', active: false, number: '', description: null,
        });
        assert.equal(result.id, 'N1');
    });

    it('create_licensee', async () => {
        expect('licensee', 'Licensee', { productNumber: 'P1', email: 'a@example.com' });
        await run(App.creates.create_licensee.operation, { productNumber: 'P1', email: 'a@example.com' });
    });

    it('sends the parent feature under the name the API uses', async () => {
        expect('license', 'License', { licenseeNumber: 'C1', licenseTemplateNumber: 'T1', parentFeature: 'L1' });
        await run(App.creates.create_license.operation, { licenseeNumber: 'C1', licenseTemplateNumber: 'T1', parentfeature: 'L1' });
    });

    it('create_license', async () => {
        expect('license', 'License', {
            licenseeNumber: 'C1', licenseTemplateNumber: 'T1', active: 'true', startDate: 'now',
        });
        await run(App.creates.create_license.operation, {
            licenseeNumber: 'C1', licenseTemplateNumber: 'T1', active: true, startDate: 'now',
        });
    });
});

describe('errors', () => {
    const create = () => run(App.creates.create_product.operation, { name: 'P', version: '1' });

    it('shows the message of NetLicensing', async () => {
        api().post(`${BASE}/product`).reply(400, failure('DuplicateEntityException', 'Product with the given number already exists.'));
        await assert.rejects(create(), /already exists/);
    });

    it('points to the API Key role on 403', async () => {
        api().post(`${BASE}/product`).reply(403, '');
        await assert.rejects(create(), /role of your API Key/);
    });

    it('lets Zapier retry on 429', async () => {
        api().post(`${BASE}/product`).reply(429, '', { 'retry-after': '5' });
        await assert.rejects(create(), { name: 'ThrottledError' });
    });

    it('points to the plan when a plan limit is reached', async () => {
        api().post(`${BASE}/product`).reply(402, failure('PaymentRequiredException', "Feature 'NOTIFICATIONS' quota exceeded."));
        await assert.rejects(create(), /plan does not allow this.*quota exceeded/);
        api().post(`${BASE}/product`).reply(402, '');
        await assert.rejects(create(), /plan does not allow this/);
    });
});

describe('a number from untrusted input', () => {
    it('cannot reach another endpoint', async () => {
        for (const number of ['../token/T1', 'A?forceCascade=true', 'A#b', 'a/b', '.', '..']) {
            // no request is mocked, and network access is off
            await assert.rejects(run(App.searches.find_licensee.operation, { number }), /cannot be used/, number);
        }
    });

    it('may hold spaces, percent signs and backslashes', async () => {
        api().get(`${BASE}/licensee/a%20b%252F%5C..`).reply(400, failure('NotFoundException', 'Requested licensee does not exist.'));
        assert.deepEqual(await run(App.searches.find_licensee.operation, { number: 'a b%2F\\..' }), []);
    });
});

describe('failures', () => {
    const find = () => run(App.searches.find_product.operation, { number: 'P1' });

    it('does not report "not found" for other errors of a search', async () => {
        api().get(`${BASE}/product/P1`).reply(500, '');
        await assert.rejects(find(), /status code 500/);
    });

    it('reports a network error', async () => {
        api().get(`${BASE}/product/P1`).replyWithError('socket hang up');
        await assert.rejects(find(), /socket hang up/);
    });

    it('does not put the API Key into the error', async () => {
        api().get(`${BASE}/product/P1`).reply(500, '');
        await assert.rejects(find(), (error) => {
            const text = `${error.message} ${error.stack}`;
            return !text.includes('test-key') && !text.includes(Buffer.from('apiKey:test-key').toString('base64'));
        });
    });

    it('waits a minute on 429 without Retry-After', async () => {
        api().get(`${BASE}/product/P1`).reply(429, '');
        await assert.rejects(find(), /"delay":60/);
    });

    it('rejects a key that may not connect', async () => {
        api().get(`${BASE}/product`).query(true).reply(403, '');
        await assert.rejects(appTester(App.authentication.test, { authData }), /Access denied/);
    });

    it('passes on errors that are not HTTP errors', async () => {
        await assert.rejects(call({}, { authData }, () => { throw new RangeError('boom'); }), RangeError);
    });
});

describe('limits', () => {
    it('refuses a list too long to read, rather than miss entries', async () => {
        api().get(`${BASE}/product`).query(true).reply(200, page([item('Product', { number: 'A' })], 0, 101));
        await assert.rejects(run(App.triggers.new_product.operation), /more than 10000 entries/);
        api().get(`${BASE}/licensee`).query(true).reply(200, page([], 0, 101));
        await assert.rejects(run(App.searches.find_licensee.operation, { email: 'a@example.com' }), /Licensee Number/);
    });

    it('reads 100 pages, a few at a time', async () => {
        for (let index = 0; index < 100; index += 1) {
            api().get(`${BASE}/product`).query({ filter: `page=${index};items=100` })
                .reply(200, page([item('Product', { number: `P${index}` })], index, 100));
        }
        const results = await run(App.triggers.new_product.operation);
        assert.deepEqual(results.map((r) => r.id), Array.from({ length: 100 }, (unused, index) => `P${index}`));
    });
});

describe('definitions', () => {
    const operations = [App.triggers, App.searches, App.creates].flatMap(Object.values);

    it('give every operation a sample with an id, and label the id', () => {
        for (const { key, operation } of operations) {
            assert.ok(operation.sample.id, key);
            assert.equal(operation.outputFields[0].key, 'id', key);
        }
    });

    it('point every find-or-create to an existing search and create', () => {
        for (const [key, entry] of Object.entries(App.searchOrCreates)) {
            assert.equal(key, entry.search);
            assert.ok(App.searches[entry.search]);
            assert.ok(App.creates[entry.create]);
        }
    });

    it('fill every dropdown from an existing trigger', () => {
        const fields = operations.flatMap(({ operation }) => operation.inputFields || []);
        for (const { dynamic } of fields.filter((field) => field.dynamic)) {
            assert.ok(App.triggers[dynamic.split('.')[0]], dynamic);
        }
    });
});

describe('webhook triggers', () => {
    const hook = (key) => App.triggers[key].operation;
    const payload = (event, type, number) => ({ entities: { Event: [{ name: event }], [type]: [{ number }] } });
    const receive = (key, bundle) => appTester(hook(key).perform, { authData, ...bundle });

    for (const [key, event, type, path] of [
        ['licensee_created', 'LICENSEE_CREATED', 'Licensee', 'licensee'],
        ['license_created', 'LICENSE_CREATED', 'License', 'license'],
    ]) {
        it(`${key} registers, receives and removes a webhook`, async () => {
            api().post(`${BASE}/notification`, (body) => {
                const sent = typeof body === 'string' ? form(body) : body;
                return sent.events === event && sent.endpoint === 'https://hooks.zapier.com/x' && sent.payload === '{$}';
            }).reply(200, page([item('Notification', { number: 'N1' })]));
            const data = await appTester(hook(key).performSubscribe, { authData, targetUrl: 'https://hooks.zapier.com/x' });
            assert.deepEqual(data, { number: 'N1' });

            api().get(`${BASE}/${path}/E1`).reply(200, page([item(type, { number: 'E1' })]));
            assert.equal((await receive(key, { cleanedRequest: payload(event, type, 'E1') }))[0].id, 'E1');

            api().delete(`${BASE}/notification/N1`).query(true).reply(204);
            await appTester(hook(key).performUnsubscribe, { authData, subscribeData: data });
        });
    }

    it('reads a payload that was not parsed', async () => {
        api().get(`${BASE}/licensee/E1`).reply(200, page([item('Licensee', { number: 'E1' })]));
        const content = JSON.stringify(payload('LICENSEE_CREATED', 'Licensee', 'E1'));
        assert.equal((await receive('licensee_created', { rawRequest: { content } }))[0].id, 'E1');
    });

    it('ignores another event', async () => {
        const cleanedRequest = payload('LICENSE_CREATED', 'License', 'L1');
        assert.deepEqual(await receive('licensee_created', { cleanedRequest }), []);
    });

    it('says when a payload cannot be read', async () => {
        await assert.rejects(receive('licensee_created', { cleanedRequest: {} }), /payload/);
    });

    it('does not fetch a number that would change the path', async () => {
        const cleanedRequest = payload('LICENSEE_CREATED', 'Licensee', '../token/T1');
        await assert.rejects(receive('licensee_created', { cleanedRequest }), /cannot be used/);
    });

    it('removes a webhook that is already gone without an error', async () => {
        api().delete(`${BASE}/notification/N1`).query(true).reply(400, failure('NotFoundException', 'gone'));
        await appTester(hook('license_created').performUnsubscribe, { authData, subscribeData: { number: 'N1' } });
    });

    it('reports other errors when removing a webhook', async () => {
        api().delete(`${BASE}/notification/N1`).query(true).reply(500, '');
        await assert.rejects(appTester(hook('license_created').performUnsubscribe, { authData, subscribeData: { number: 'N1' } }), /500/);
    });

    it('offers one page of samples', async () => {
        api().get(`${BASE}/license`).query({ filter: 'page=0;items=100' }).reply(200, page([item('License', { number: 'L1' })], 0, 5));
        assert.equal((await appTester(hook('license_created').performList, { authData })).length, 1);
    });

    it('replace the polling New Licensee and New Product in the editor', () => {
        for (const key of ['new_licensee', 'new_product']) assert.equal(App.triggers[key].display.hidden, true, key);
    });
});

describe('license template dropdown', () => {
    it('lists the templates', async () => {
        api().get(`${BASE}/licensetemplate`).query(true).reply(200, page([item('LicenseTemplate', { number: 'T1', name: 'Pro' })]));
        assert.equal((await run(App.triggers.license_template.operation))[0].name, 'Pro');
    });
});

describe('find licensee by email', () => {
    const find = (inputData) => run(App.searches.find_licensee.operation, inputData);

    it('matches the email regardless of case, on any page', async () => {
        api().get(`${BASE}/licensee`).query({ filter: 'page=0;items=100' })
            .reply(200, page([item('Licensee', { number: 'A', email: 'other@example.com' }), item('Licensee', { number: 'B' })], 0, 2));
        api().get(`${BASE}/licensee`).query({ filter: 'page=1;items=100' })
            .reply(200, page([item('Licensee', { number: 'C', email: 'Jane@Example.com' })], 1, 2));
        assert.deepEqual((await find({ email: ' jane@example.com ' })).map((r) => r.id), ['C']);
    });

    it('asks for a number or an email', async () => {
        await assert.rejects(find({}), /Licensee Number or an Email/);
    });
});

describe('license lifecycle', () => {
    for (const [key, path, type] of [['set_licensee_active', 'licensee', 'Licensee'], ['set_license_active', 'license', 'License']]) {
        it(`${key} changes only the status`, async () => {
            api().post(`${BASE}/${path}/N1`, (body) => {
                assert.deepEqual(typeof body === 'string' ? form(body) : { ...body }, { active: 'false' });
                return true;
            }).reply(200, page([item(type, { number: 'N1', active: false })]));
            assert.equal((await run(App.creates[key].operation, { number: 'N1', active: false })).active, false);
        });

        it(`${key} refuses a number that would change the path`, async () => {
            await assert.rejects(run(App.creates[key].operation, { number: '../product/P1', active: false }), /cannot be used/);
        });
    }

    const validation = (number, valid) => ({
        type: 'ProductModuleValidation',
        list: [],
        property: [{ name: 'productModuleNumber', value: number }, { name: 'valid', value: valid }],
    });

    it('validate_licensee returns the modules and two summaries', async () => {
        api().post(`${BASE}/licensee/C1/validate`).reply(200, page([validation('M1', 'true'), validation('M2', 'false')]));
        const result = await run(App.creates.validate_licensee.operation, { number: 'C1' });
        assert.deepEqual([result.id, result.anyValid, result.allValid], ['C1', true, false]);
        assert.deepEqual(result.modules.map((m) => [m.productModuleNumber, m.valid]), [['M1', true], ['M2', false]]);
    });

    it('validate_licensee is not valid without modules, and passes the product on', async () => {
        api().post(`${BASE}/licensee/C1/validate`, (body) => String(new URLSearchParams(body)).includes('productNumber=P1'))
            .reply(200, page([]));
        const result = await run(App.creates.validate_licensee.operation, { number: 'C1', productNumber: 'P1' });
        assert.deepEqual([result.anyValid, result.allValid], [false, false]);
    });
});

describe('errors a user can cause', () => {
    it('are Zapier errors, not plain ones', async () => {
        await assert.rejects(run(App.searches.find_product.operation, { number: 'a/b' }), { name: 'AppError' });
        await assert.rejects(run(App.searches.find_product.operation, {}), { name: 'AppError', message: /Enter a Product Number/ });
    });
});

describe('dropdown lists', () => {
    for (const [key, path] of [['license', 'license'], ['license_template', 'licensetemplate']]) {
        it(`${key} loads the page Zapier asks for`, async () => {
            api().get(`${BASE}/${path}`).query({ filter: 'page=2;items=100' }).reply(200, page([]));
            const { operation } = App.triggers[key];
            assert.equal(operation.canPaginate, true);
            assert.deepEqual(await appTester(operation.perform, { authData, meta: { page: 2 } }), []);
        });
    }
});

describe('validation lifetime', () => {
    it('is returned as ISO 8601 (D023)', async () => {
        api().post(`${BASE}/licensee/C1/validate`).reply(200, { ...page([]), ttl: '2026-12-15T10:00:00.000Z' });
        const result = await run(App.creates.validate_licensee.operation, { number: 'C1' });
        assert.equal(result.ttl, '2026-12-15T10:00:00.000Z');
    });
});

describe('dry run', () => {
    const validate = (inputData) => run(App.creates.validate_licensee.operation, { number: 'C1', ...inputData });

    it('is sent only when asked for', async () => {
        let body;
        api().post(`${BASE}/licensee/C1/validate`, (b) => { body = form(b); return true; }).times(2).reply(200, page([]));
        await validate({ dryRun: true });
        assert.equal(body.dryRun, 'true');
        await validate({ dryRun: false });
        assert.equal(body.dryRun, undefined);
    });
});

describe('license fields', () => {
    it('returns the price and terms of a license', async () => {
        const fields = {
            number: 'L1', price: '10.00', hidden: 'false', startDate: '2026-12-13T17:36:24.223Z', timeVolume: '30', productModuleNumber: 'M1',
        };
        api().get(`${BASE}/license`).query(true).reply(200, page([item('License', fields)]));
        const [license] = await run(App.triggers.license.operation);
        assert.deepEqual(
            [license.price, license.hidden, license.startDate, license.timeVolume, license.productModuleNumber],
            [10, false, fields.startDate, 30, 'M1'],
        );
        const keys = App.triggers.license_created.operation.outputFields.map((field) => field.key);
        for (const key of Object.keys(fields)) assert.ok(keys.includes(key), key);
    });
});

describe('dates', () => {
    it('are ISO-8601 with a time zone, as Zapier requires (D023)', async () => {
        const fields = { number: 'C1', consentTimestamp: '2026-09-25 12:38:31.499', note: '2026-09-25 text' };
        api().get(`${BASE}/licensee`).query(true).reply(200, page([item('Licensee', fields)]));
        const [licensee] = await run(App.triggers.new_licensee.operation);
        assert.equal(licensee.consentTimestamp, '2026-09-25T12:38:31.499Z');
        assert.equal(licensee.note, '2026-09-25 text');
        const keys = App.triggers.licensee_created.operation.outputFields.map((field) => field.key);
        assert.ok(keys.includes('consentTimestamp'));
    });
});

describe('license dates', () => {
    it('are ISO-8601 with a time zone in license records too', async () => {
        const fields = { number: 'L1', startDate: '2026-12-13 17:36:24.223', sessionId_fp01: '2026-12-13T17:36:24Z' };
        api().get(`${BASE}/license`).query(true).reply(200, page([item('License', fields)]));
        const [license] = await appTester(App.triggers.license_created.operation.performList, { authData });
        assert.equal(license.startDate, '2026-12-13T17:36:24.223Z');
        assert.equal(license.sessionId_fp01, '2026-12-13T17:36:24Z');
    });
});

describe('search by product', () => {
    const licensee = (number, productNumber) => item('Licensee', { number, productNumber, email: 'a@example.com' });
    const find = (inputData) => run(App.searches.find_licensee.operation, inputData);

    it('returns only the licensees of the product', async () => {
        api().get(`${BASE}/licensee`).query(true).reply(200, page([licensee('C1', 'P1'), licensee('C2', 'P2')]));
        assert.deepEqual((await find({ email: 'a@example.com', productNumber: 'P2' })).map((r) => r.id), ['C2']);
    });

    it('applies to a search by number too', async () => {
        api().get(`${BASE}/licensee/C1`).reply(200, page([licensee('C1', 'P1')]));
        assert.deepEqual(await find({ number: 'C1', productNumber: 'P2' }), []);
    });
});

describe('what the user is told', () => {
    it('why a new license could not be read', async () => {
        const cleanedRequest = { entities: { Event: [{ name: 'LICENSE_CREATED' }] } };
        await assert.rejects(
            appTester(App.triggers.license_created.operation.perform, { authData, cleanedRequest }),
            /license template has no price/,
        );
    });

    it('which number is missing', async () => {
        await assert.rejects(run(App.searches.find_product.operation, {}), /Enter a Product Number/);
    });
});

describe('dropdown entries', () => {
    for (const [key, path, type] of [['new_product', 'product', 'Product'], ['new_licensee', 'licensee', 'Licensee'],
        ['license', 'license', 'License'], ['license_template', 'licensetemplate', 'LicenseTemplate']]) {
        it(`${key} can be told apart without a name`, async () => {
            api().get(`${BASE}/${path}`).query(true).reply(200, page([item(type, { number: 'N1', name: 'Ann' }), item(type, { number: 'N2' })]));
            const results = await appTester(App.triggers[key].operation.perform, { authData, meta: { page: 0 } });
            assert.deepEqual(results.map((r) => r.label), ['Ann (N1)', 'N2']);
        });
    }

    it('are what every dropdown shows', () => {
        const fields = [...Object.values(App.creates), ...Object.values(App.searches)].flatMap((entry) => entry.operation.inputFields);
        // A licensing model has a name and no number.
        for (const field of fields.filter((f) => f.dynamic)) {
            assert.match(field.dynamic, /\.number\.label$|^licensing_model_list\.name\.label$/, field.key);
        }
    });
});

describe('values as NetLicensing holds them', () => {
    const fields = {
        number: 'C1', zip: '01067', companyName: '007', fullName: 'false', email: '0', city: '1e3', active: 'true',
    };

    it('keeps text as text', async () => {
        api().get(`${BASE}/licensee/C1`).reply(200, page([item('Licensee', fields)]));
        const [licensee] = await run(App.searches.find_licensee.operation, { number: 'C1' });
        for (const [key, value] of Object.entries(fields)) assert.strictEqual(licensee[key], key === 'active' ? true : value, key);
    });

    it('keeps the module number of a validation', async () => {
        api().post(`${BASE}/licensee/C1/validate`).reply(200, page([
            item('ProductModuleValidation', { productModuleNumber: '007', productModuleName: '1', valid: 'true' }),
        ]));
        const { modules } = await run(App.creates.validate_licensee.operation, { number: 'C1' });
        assert.deepEqual(modules, [{ productModuleNumber: '007', productModuleName: '1', valid: true }]);
    });

    it('finds a licensee by email among unusual ones', async () => {
        api().get(`${BASE}/licensee`).query(true).reply(200, page([
            item('Licensee', { number: 'C1', email: '0' }), item('Licensee', { number: 'C2', email: ' A@example.com ' }),
        ]));
        const found = await run(App.searches.find_licensee.operation, { email: 'a@example.com' });
        assert.deepEqual(found.map((r) => r.id), ['C2']);
    });

    it('stores an email without surrounding spaces', async () => {
        api().post(`${BASE}/licensee`, (body) => form(body).email === 'a@example.com').reply(200, page([item('Licensee', { number: 'C1' })]));
        await run(App.creates.create_licensee.operation, { productNumber: 'P1', email: ' a@example.com ' });
    });
});

describe('Active without a value', () => {
    for (const key of ['set_licensee_active', 'set_license_active']) {
        it(`${key} changes nothing`, async () => {
            for (const active of ['', undefined, 'maybe']) {
                await assert.rejects(run(App.creates[key].operation, { number: 'N1', active }), /Choose Yes or No/);
            }
        });
    }
});

describe('Yes and No from a previous step', () => {
    const sent = (path, type) => {
        let body;
        api().post(`${BASE}/${path}`, (b) => { body = form(b); return true; }).reply(200, page([item(type, { number: 'N1' })]));
        return () => body;
    };

    it('are sent as NetLicensing reads them, which takes anything but "true" as no', async () => {
        const body = sent('product', 'Product');
        await run(App.creates.create_product.operation, { name: 'P', active: ' No ', licenseeAutoCreate: 'YES' });
        assert.deepEqual(body(), { name: 'P', active: 'false', licenseeAutoCreate: 'true' });
    });

    it('also count as 1 and 0', async () => {
        const body = sent('license/N1', 'License');
        await run(App.creates.set_license_active.operation, { number: 'N1', active: '1' });
        assert.deepEqual(body(), { active: 'true' });
    });

    it('refuse anything else, instead of storing it as no', async () => {
        await assert.rejects(run(App.creates.create_licensee.operation, { productNumber: 'P1', active: 'on hold' }), /Choose Yes or No for Active/);
    });

    it('turn Dry Run off with "false"', async () => {
        const body = sent('licensee/C1/validate', 'Licensee');
        await run(App.creates.validate_licensee.operation, { number: 'C1', dryRun: 'false' });
        assert.equal(body().dryRun, undefined);
    });
});

describe('license terms', () => {
    it('are sent for floating and grace period licenses', async () => {
        let body;
        api().post(`${BASE}/license`, (b) => { body = form(b); return true; }).reply(200, page([item('License', { number: 'L1' })]));
        await run(App.creates.create_license.operation, {
            licenseeNumber: 'C1', licenseTemplateNumber: 'T1', maxSessions: 5, hidden: 'true', gracePeriod: false,
        });
        assert.deepEqual(body, {
            licenseeNumber: 'C1', licenseTemplateNumber: 'T1', maxSessions: '5', hidden: 'true', gracePeriod: 'false',
        });
    });

    it('leave out price and currency, which NetLicensing takes from the template', async () => {
        let body;
        api().post(`${BASE}/license`, (b) => { body = form(b); return true; }).reply(200, page([item('License', { number: 'L1' })]));
        await run(App.creates.create_license.operation, {
            licenseeNumber: 'C1', licenseTemplateNumber: 'T1', price: 99, currency: 'USD',
        });
        assert.deepEqual(body, { licenseeNumber: 'C1', licenseTemplateNumber: 'T1' });
    });
});

describe('the client outside an operation', () => {
    it('is not disturbed by keeping the values', async () => {
        api().get(`${BASE}/product`).reply(200, page([item('Product', { number: 'P1' })]));
        const client = await import('netlicensing-client');
        const context = client.Context();
        context.setSecurityMode(client.Constants.SecurityMode.APIKEY_IDENTIFICATION);
        context.setApiKey('test-key');
        assert.equal((await client.ProductService.list(context)).length, 1);
    });

    it('nor is an answer without entities or a number', async () => {
        api().post(`${BASE}/product`).reply(200, { infos: { info: [] }, items: { item: [item('Product', { name: 'x' })] } });
        const result = await run(App.creates.create_product.operation, { name: 'x', version: '1' });
        assert.equal(result.name, 'x');
        api().delete(`${BASE}/notification/N1`).query(true).reply(204, '');
        assert.deepEqual(await appTester(App.triggers.licensee_created.operation.performUnsubscribe, { authData, subscribeData: { number: 'N1' } }), {});
    });
});

describe('payment provider credentials', () => {
    const stripe = item('PaymentMethod', {
        number: 'STRIPE',
        active: 'true',
        'paypal.subject': 'me@example.com',
        'stripe.accessToken': 'sk-fake',
        'stripe.refreshToken': 'rt-fake',
        'stripe.publishableKey': 'pk-fake',
    });
    const steps = [
        ['searches', 'find_payment_method', 'get'],
        ['searches', 'find_payment_methods', 'get'],
        ['triggers', 'payment_method_list', 'get'],
        ['creates', 'update_payment_method', 'post'],
    ];
    for (const [group, key, method] of steps) {
        it(`${key} returns only the fields it declares`, async () => {
            api()[method](/paymentmethod/).reply(200, page([stripe]));
            const result = await run(App[group][key].operation, { number: 'STRIPE', active: 'true' });
            const text = JSON.stringify(result);
            for (const secret of ['sk-fake', 'rt-fake', 'pk-fake']) assert.ok(!text.includes(secret), secret);
            const record = [result].flat()[0];
            const method1 = record.results?.[0] || record;
            assert.deepEqual([method1.number, method1.active, method1.paypalSubject], ['STRIPE', true, 'me@example.com']);
        });
    }
});

describe('a Multi-Feature module', () => {
    const feature = (name, valid) => ({ name, list: [], property: [{ name: 'valid', value: valid }] });
    const validation = (number, licensingModel, features = []) => ({
        type: 'ProductModuleValidation',
        list: features,
        property: Object.entries({ productModuleNumber: number, licensingModel, valid: 'true' })
            .map(([name, value]) => ({ name, value })),
    });
    const validate = async (...modules) => {
        api().post(`${BASE}/licensee/C1/validate`).reply(200, page(modules));
        const result = await run(App.creates.validate_licensee.operation, { number: 'C1' });
        return [result.anyValid, result.allValid, result.modules.map((module) => module.valid)];
    };

    // NetLicensing says the module is valid even when no feature of it is.
    it('does not count without a licensed feature', async () => {
        const module = validation('M1', 'MultiFeature', [feature('A', 'false'), feature('B', 'false')]);
        assert.deepEqual(await validate(module), [false, false, [true]]);
    });

    it('does not count without features', async () => {
        assert.deepEqual(await validate(validation('M1', 'MultiFeature')), [false, false, [true]]);
    });

    it('counts with one licensed feature', async () => {
        const module = validation('M1', 'MultiFeature', [feature('A', 'false'), feature('B', 'true')]);
        assert.deepEqual(await validate(module), [true, true, [true]]);
    });

    it('leaves other modules as they are', async () => {
        const unlicensed = validation('M1', 'MultiFeature', [feature('A', 'false')]);
        assert.deepEqual(await validate(unlicensed, validation('M2', 'Subscription')), [true, false, [true, true]]);
    });
});

describe('a promo code', () => {
    const find = () => run(App.searches.find_promo_discount.operation, { number: 'P1', promoCode: 'NOPE' });

    it('that does not exist finds nothing', async () => {
        api().post(`${BASE}/product/P1/discount/NOPE/resolve`).reply(400, failure('NotFoundException', 'Requested discount does not exist.'));
        assert.deepEqual(await find(), []);
    });

    it('still reports other errors', async () => {
        api().post(`${BASE}/product/P1/discount/NOPE/resolve`).reply(400, failure('BadRequestException', 'Broken.'));
        await assert.rejects(find(), /Broken/);
    });
});

describe('custom filters', () => {
    const licensees = [
        item('Licensee', { number: 'A', name: 'Ann', active: 'true' }),
        item('Licensee', { number: 'B', name: 'Bob', active: 'false' }),
        item('Licensee', { number: 'C', active: 'true' }),
    ];
    const list = (filter, items, index = 0, pages = 1) => api().get(`${BASE}/licensee`).query({ filter }).reply(200, page(items, index, pages));
    const find = (inputData) => run(App.searches.find_licensees.operation, inputData);
    const ids = (result) => result.flatMap((record) => record.results.map((found) => found.id));

    // NetLicensing ignores filters it does not know and returns everything.
    it('keep only the entries that have that value, and are not sent', async () => {
        list('page=0;items=100', licensees);
        assert.deepEqual(ids(await find({ customFilters: { name: 'Ann' } })), ['A']);
    });

    it('read Yes and No as NetLicensing writes them', async () => {
        list('page=0;items=100', licensees);
        assert.deepEqual(ids(await find({ customFilters: { active: 'No' } })), ['B']);
    });

    it('find nothing for an empty value or a property no entry has', async () => {
        for (const customFilters of [{ name: '' }, { name: null }, { nickname: 'Ann' }]) {
            list('page=0;items=100', licensees);
            assert.deepEqual(await find({ customFilters }), []);
        }
    });

    it('keep the filters of the step, and read further pages', async () => {
        list('productNumber=P1;page=0;items=100', licensees.slice(0, 1), 0, 2);
        list('productNumber=P1;page=1;items=100', licensees.slice(1, 2), 1, 2);
        assert.deepEqual(ids(await find({ productNumber: 'P1', customFilters: { name: 'Bob' } })), ['B']);
    });

    it('refuse a list too long to search', async () => {
        list('page=0;items=100', licensees, 0, 101);
        await assert.rejects(find({ customFilters: { name: 'Zoe' } }), /more than 10000 entries/);
    });
});

describe('a long list', () => {
    const pages = () => {
        const seen = { requested: [], open: 0, most: 0 };
        api().get(`${BASE}/product`).query(true).times(10).optionally().reply(async (request) => {
            const index = Number(new URL(request.url).searchParams.get('filter').match(/page=(\d+)/)[1]);
            seen.requested.push(index);
            seen.open += 1;
            seen.most = Math.max(seen.most, seen.open);
            await new Promise((resolve) => setTimeout(resolve, 20));
            seen.open -= 1;
            return [200, page(Array.from({ length: 100 }, (unused, row) => item('Product', { number: `P${index}-${row}` })), index, 10)];
        });
        return seen;
    };

    it('is read several pages at a time, in order', async () => {
        const seen = pages();
        const [{ results }] = await run(App.searches.find_products.operation, { limit: 1000 });
        assert.equal(results.length, 1000);
        assert.deepEqual([results[0].id, results[999].id], ['P0-0', 'P9-99']);
        assert.ok(seen.most > 1 && seen.most <= 5, `${seen.most} at once`);
    });

    it('reads no more pages than the Limit needs', async () => {
        const seen = pages();
        const [{ results }] = await run(App.searches.find_products.operation, { limit: 250 });
        assert.equal(results.length, 250);
        assert.deepEqual([...seen.requested].sort(), [0, 1, 2]);
    });
});

describe('token secrets', () => {
    const key = '11111111-2222-3333-4444-555555551234';
    const tokens = [
        item('Token', { number: key, tokenType: 'APIKEY', privateKey: 'fake-private' }),
        item('Token', { number: 'SHOPTOKEN1', tokenType: 'SHOP', shopURL: 'https://go.netlicensing.io/shop/v2/?shoptoken=SHOPTOKEN1' }),
    ];

    it('Find Tokens shows only the end of an API Key', async () => {
        api().get(`${BASE}/token`).query(true).reply(200, page(tokens));
        const result = await run(App.searches.find_tokens.operation);
        const [apiKey, shop] = result[0].results;
        assert.deepEqual([apiKey.id, apiKey.number, shop.number], ['...1234', '...1234', 'SHOPTOKEN1']);
        assert.ok(!JSON.stringify(result).includes(key));
        assert.ok(!JSON.stringify(result).includes('fake-private'));
    });

    for (const [what, operation, method] of [
        ['Find Token', App.searches.find_token.operation, 'get'],
        ['Create Token', App.creates.create_token.operation, 'post'],
    ]) {
        it(`${what} keeps the number, and no private key`, async () => {
            api()[method](/token/).reply(200, page(tokens.slice(0, 1)));
            const result = await run(operation, { number: key, tokenType: 'APIKEY' });
            assert.equal([result].flat()[0].number, key);
            assert.ok(!JSON.stringify(result).includes('fake-private'));
        });
    }
});

describe('webhook addresses of others', () => {
    const endpointOf = async (endpoint) => {
        api().get(`${BASE}/notification/N1`).reply(200, page([item('Notification', { number: 'N1', name: 'x', endpoint })]));
        return (await run(App.searches.find_notification.operation, { number: 'N1' }))[0].endpoint;
    };

    it('hides Make addresses, which are all it takes to call them', async () => {
        for (const host of ['hook.eu1.make.com', 'hook.integromat.com', 'hook.eu1.make.celonis.com']) {
            assert.equal(await endpointOf(`https://${host}/abc123`), `https://${host}/***`);
        }
    });

    it('leaves other addresses alone', async () => {
        for (const endpoint of ['https://example.com/make.com/abc', 'https://notmake.com/abc', 'not an address']) {
            assert.equal(await endpointOf(endpoint), endpoint);
        }
    });
});

describe('a licensee that stores eMail', () => {
    it('is found by email', async () => {
        api().get(`${BASE}/licensee`).query(true).reply(200, page([item('Licensee', { number: 'C1', eMail: 'Ann@Example.com ' })]));
        const [found] = await run(App.searches.find_licensee.operation, { email: 'ann@example.com' });
        assert.equal(found.id, 'C1');
    });
});

describe('warning levels', () => {
    const { operation } = App.triggers.warning_level_changed;
    const summary = (red = [], yellow = [], green = []) => JSON.stringify({ RED: red, YELLOW: yellow, GREEN: green });

    it('are the ones of the licensee, not the ones the caller claims', async () => {
        api().get(`${BASE}/licensee/C1`).reply(200, page([item('Licensee', { number: 'C1', warningLevelSummary: summary([], ['M1']) })]));
        const cleanedRequest = {
            entities: {
                Event: [{ name: 'WARNING_LEVEL_CHANGED' }],
                Licensee: [{ number: 'C1' }],
                ProductModuleValidation: [
                    { productModuleNumber: 'M1', warningLevel: 'RED' }, { productModuleNumber: 'M9', warningLevel: 'RED' },
                ],
            },
        };
        const [record] = await appTester(operation.perform, { authData, cleanedRequest });
        assert.deepEqual(record.modules, [{ productModuleNumber: 'M1', warningLevel: 'YELLOW' }]);
    });

    it('cope with a payload without modules, and a summary without every level', async () => {
        api().get(`${BASE}/licensee/C1`).times(2)
            .reply(200, page([item('Licensee', { number: 'C1', warningLevelSummary: '{"RED":["M1"]}' })]));
        const changed = async (modules) => {
            const cleanedRequest = { entities: { Event: [{ name: 'WARNING_LEVEL_CHANGED' }], Licensee: [{ number: 'C1' }], ...modules } };
            return (await appTester(operation.perform, { authData, cleanedRequest }))[0].modules;
        };
        assert.deepEqual(await changed({}), []);
        assert.deepEqual(
            await changed({ ProductModuleValidation: [{ productModuleNumber: 'M1' }] }),
            [{ productModuleNumber: 'M1', warningLevel: 'RED' }],
        );
    });

    it('give the test records modules, the ones with warnings first', async () => {
        api().get(`${BASE}/licensee`).query(true).reply(200, page([
            item('Licensee', { number: 'C1' }),
            item('Licensee', { number: 'C2', warningLevelSummary: 'not JSON' }),
            item('Licensee', { number: 'C3', warningLevelSummary: summary([], [], ['M2']) }),
            item('Licensee', { number: 'C4', warningLevelSummary: summary(['M1'], [], ['M2']) }),
        ]));
        const records = await appTester(operation.performList, { authData });
        assert.deepEqual(records.map((record) => record.number), ['C4', 'C3', 'C1', 'C2']);
        assert.deepEqual(records[0].modules.map(({ productModuleNumber, warningLevel }) => [productModuleNumber, warningLevel]), [
            ['M1', 'RED'], ['M2', 'GREEN'],
        ]);
        assert.deepEqual(records[3].modules, []);
    });
});

describe('the NetLicensing schema', () => {
    it('allows lists inside lists, which are kept', async () => {
        const nested = {
            ...item('Product', { number: 'P1' }),
            list: [{
                name: 'discount',
                property: [{ name: 'totalPrice', value: '100' }],
                list: [{ name: 'tier', property: [{ name: 'quantity', value: '2' }], list: [] }],
            }],
        };
        api().get(`${BASE}/product/P1`).reply(200, page([nested]));
        const [product] = await run(App.searches.find_product.operation, { number: 'P1' });
        assert.deepEqual(product.discounts, [{ totalPrice: 100, tier: [{ quantity: 2 }] }]);
    });

    for (const [type, path, key, input] of [
        ['Product', 'product', 'find_product', 'P1'],
        ['Licensee', 'licensee', 'find_licensee', 'C1'],
        ['Transaction', 'transaction', 'find_transaction', 'R1'],
    ]) {
        it(`gives ${type} the inUse flag the API describes`, async () => {
            api().get(`${BASE}/${path}/${input}`).reply(200, page([item(type, { number: input, inUse: 'true' })]));
            const { operation } = App.searches[key];
            assert.equal((await run(operation, { number: input }))[0].inUse, true);
            assert.ok(operation.outputFields.some((field) => field.key === 'inUse' && field.type === 'boolean'));
        });
    }
});

// Zapier logs the responses of every request, and does not see the keys that
// NetLicensing sends in them as name and value pairs.
describe('Zapier\'s HTTP log', () => {
    it('gets no request of the app', () => {
        assert.equal(App.flags.skipHttpPatch, true);
    });
});

describe('a list scoped by a mapped value that turns out empty', () => {
    const filled = { licenseeNumber: '{{123__number}}', productNumber: '{{123__product}}' };
    const searches = [
        ['find_licenses', 'licenseeNumber', 'Licensee Number'], ['find_licensees', 'productNumber', 'Product Number'],
        ['find_licensee', 'productNumber', 'Product Number'],
    ];
    for (const [key, field, label] of searches) {
        it(`${key} fails instead of listing everything`, async () => {
            const inputData = { [field]: '', email: 'a@example.com' };
            const bundle = { authData, inputData, inputDataRaw: { [field]: filled[field] } };
            await assert.rejects(appTester(App.searches[key].operation.perform, bundle), { name: 'AppError', message: new RegExp(`${label} is empty`) });
        });
    }

    it('lists everything when the field was not filled in', async () => {
        api().get(`${BASE}/license`).query({ filter: 'page=0;items=100' }).reply(200, page([]));
        const bundle = { authData, inputData: { licenseeNumber: '' }, inputDataRaw: {} };
        assert.deepEqual(await appTester(App.searches.find_licenses.operation.perform, bundle), []);
    });
});

describe('a search that finds nothing', () => {
    it('is empty for a parent that does not exist', async () => {
        api().get(`${BASE}/license`).query(true).reply(200, failure('FilterValueEntityNotFound', 'No entity found by filter value number.'));
        assert.deepEqual(await run(App.searches.find_licenses.operation, { licenseeNumber: 'NOPE' }), []);
    });

    it('is empty for a payment method NetLicensing does not support', async () => {
        api().get(`${BASE}/paymentmethod/STRIPE_OLD`).reply(400, failure('MalformedRequestException', 'Requested payment method is not supported.'));
        assert.deepEqual(await run(App.searches.find_payment_method.operation, { number: 'STRIPE_OLD' }), []);
    });

    it('still fails for another malformed request', async () => {
        api().get(`${BASE}/paymentmethod/PAYPAL`).reply(400, failure('MalformedRequestException', 'Something else.'));
        await assert.rejects(run(App.searches.find_payment_method.operation, { number: 'PAYPAL' }), /Something else/);
    });
});

describe('a custom filter', () => {
    const template = item('LicenseTemplate', { number: 'T1', price: '10.00', startDate: '2026-01-02 10:00:00' });
    for (const custom of [{ price: '10' }, { price: '10.00' }, { id: 'T1' }, { startDate: '2026-01-02T10:00:00Z' }, { startDate: '2026-01-02 10:00:00' }]) {
        it(`matches ${JSON.stringify(custom)}`, async () => {
            api().get(`${BASE}/licensetemplate`).query(true).reply(200, page([template]));
            const [result] = await run(App.searches.find_license_templates.operation, { customFilters: custom });
            assert.equal(result.count, 1);
        });
    }

    for (const custom of [{ price: '11' }, { price: '' }]) {
        it(`does not match ${JSON.stringify(custom)}`, async () => {
            api().get(`${BASE}/licensetemplate`).query(true).reply(200, page([template]));
            assert.deepEqual(await run(App.searches.find_license_templates.operation, { customFilters: custom }), []);
        });
    }
});

describe('a property named like a list', () => {
    it('is kept, and the list gets another name', async () => {
        const discount = { name: 'discount', list: [], property: [{ name: 'totalPrice', value: '100' }] };
        api().get(`${BASE}/product/P1`).reply(200, page([{ ...item('Product', { number: 'P1', discounts: 'x' }), list: [discount] }]));
        const [product] = await run(App.searches.find_product.operation, { number: 'P1' });
        assert.equal(product.discounts, 'x');
        assert.equal(product.discountsList.length, 1);
    });

    it('does so inside a validated module too', async () => {
        const feature = { name: 'valid', list: [], property: [] };
        api().post(`${BASE}/licensee/C1/validate`).reply(200, page([{ ...item('ProductModuleValidation', { productModuleNumber: 'M1', valid: 'true' }), list: [feature] }]));
        const result = await run(App.creates.validate_licensee.operation, { number: 'C1' });
        assert.match(JSON.stringify(result), /validList/);
    });
});

describe('the Licensee and Product dropdowns', () => {
    for (const [key, path, type] of [['new_product', 'product', 'Product'], ['new_licensee', 'licensee', 'Licensee']]) {
        const { operation } = App.triggers[key];
        const dropdown = (meta) => appTester(operation.perform, { authData, meta: { isFillingDynamicDropdown: true, ...meta } });

        it(`${key} loads one page at a time, however long the list is`, async () => {
            assert.equal(operation.canPaginate, true);
            api().get(`${BASE}/${path}`).query({ filter: 'page=3;items=100' }).reply(200, page([item(type, { number: 'N301' })], 3, 500));
            const records = await dropdown({ page: 3 });
            assert.deepEqual(records.map((record) => record.id), ['N301']);
        });

        it(`${key} has no second page when an older Zap polls it`, async () => {
            assert.deepEqual(await appTester(operation.perform, { authData, meta: { page: 1 } }), []);
        });
    }
});

describe('the payment method dropdown', () => {
    it('has one page, because NetLicensing ignores paging for payment methods', async () => {
        const { operation } = App.triggers.payment_method_list;
        assert.ok(!operation.canPaginate);
        assert.deepEqual(await appTester(operation.perform, { authData, meta: { page: 1 } }), []);
    });
});

describe('test records of Warning Level Changed', () => {
    it('name every module field', async () => {
        api().get(`${BASE}/licensee`).query(true).reply(200, page([item('Licensee', { number: 'C1', warningLevelSummary: '{"RED":["M1"]}' })]));
        const [record] = await appTester(App.triggers.warning_level_changed.operation.performList, { authData });
        assert.deepEqual(record.modules, [{
            productModuleNumber: 'M1', productModuleName: null, licensingModel: null, warningLevel: 'RED', valid: null,
        }]);
    });
});

describe('the fields of an update', () => {
    it('do not show help that only fits a create', () => {
        const fields = Object.values(App.creates).filter(({ key }) => key.startsWith('update_')).flatMap(({ operation }) => operation.inputFields);
        for (const { key, helpText } of fields) assert.doesNotMatch(helpText || '', /\(required\)|Taken from the template|days if empty|Generated by/, key);
    });
});

describe('find pricing table, when the render fails', () => {
    const render = (status, message) => api()
        .get(`${BASE}/licensingmodel/PricingTable/render`)
        .query({ productModuleNumber: 'M1' })
        .reply(status, `<!DOCTYPE html><html><body><h1>\n\t${message}\n</h1></body></html>`);
    const find = () => run(App.searches.find_pricing_table.operation, { number: 'M1' });

    // The two answers the service gives for a module without a pricing table.
    for (const message of ['Requested product module does not exist.', 'Product Module has wrong Licensing Model.']) {
        it(`finds nothing for "${message}"`, async () => {
            render(400, message);
            assert.deepEqual(await find(), []);
        });
    }

    // NetLicensing reports a missing entity with 400, so a 404 is something else.
    for (const [status, message] of [[404, 'Not Found'], [400, 'Something else.']]) {
        it(`does not hide ${status} "${message}" as nothing found`, async () => {
            render(status, message);
            await assert.rejects(find, new RegExp(String(status)));
        });
    }
});

describe('a quantity of zero', () => {
    it('still counts as filled in next to the other quantity', async () => {
        await assert.rejects(
            run(App.creates.validate_licensee.operation, {
                number: 'C1',
                moduleParameters: [{ productModuleNumber: 'M1', usedQuantity: 0, reserveQuantity: 5 }],
            }),
            /not both/,
        );
    });
});

describe('help texts', () => {
    const helpOf = (fields, key) => fields.find((field) => field.key === key).helpText;

    it('says how the Find All steps compare their match', () => {
        for (const key of ['find_countries', 'find_currencies', 'find_license_types', 'find_licensing_models']) {
            const help = helpOf(App.searches[key].operation.inputFields, 'match');
            assert.match(help, /code or name/, key);
            assert.match(help, /ignoring case/, key);
            assert.doesNotMatch(help, /exactly/, key);
        }
    });

    it('names every step of the authentication that needs the admin role', () => {
        assert.match(helpOf(App.authentication.fields, 'apiKey'), /creating API Key tokens/);
    });

    it('does not promise a signed offline result', () => {
        const fields = App.creates.validate_licensee.operation.inputFields;
        assert.match(helpOf(fields, 'forOfflineUse'), /no signature/);
        assert.match(helpOf(fields, 'customProperties'), /properties of the licensee/);
    });

    it('samples a country as it is returned: known by its name', () => {
        const { sample } = App.searches.find_countries.operation;
        assert.equal(sample.results[0].id, sample.results[0].name);
    });
});
