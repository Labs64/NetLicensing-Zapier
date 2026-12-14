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
        assert.deepEqual(Object.keys(App.triggers), ['new_product', 'new_licensee']);
        assert.deepEqual(Object.keys(App.searches), ['find_product', 'find_licensee']);
        assert.deepEqual(Object.keys(App.searchOrCreates), ['find_product', 'find_licensee']);
        assert.deepEqual(Object.keys(App.creates), ['create_product', 'create_licensee', 'create_license']);
    });
});

describe('authentication', () => {
    it('accepts a valid API Key', async () => {
        api().get(`${BASE}/product`).query({ filter: 'page=0;items=1' }).reply(200, page([]));
        assert.deepEqual(await appTester(App.authentication.test, { authData }), { connected: true });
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
        await assert.rejects(run(App.searches.find_product.operation, {}), /number/);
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
});

describe('a number from untrusted input', () => {
    it('cannot reach another endpoint', async () => {
        for (const number of ['../token/T1', 'A?forceCascade=true', 'A#b', 'a/b', '.', '..']) {
            // no request is mocked, and network access is off
            await assert.rejects(run(App.searches.find_licensee.operation, { number }), /cannot be searched/, number);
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
    it('stops a trigger after 100 pages', async () => {
        const calls = api().get(`${BASE}/product`).query(true).times(100)
            .reply(200, page([item('Product', { number: 'A' })], 0, 1000));
        assert.equal((await run(App.triggers.new_product.operation)).length, 100);
        assert.ok(calls.isDone());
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
