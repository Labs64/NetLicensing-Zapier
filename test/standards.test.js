// Zapier's integration checks and publishing requirements, as far as code can
// show them. https://docs.zapier.com/platform/publish/integration-checks-reference
const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { default: nock } = require('nock');
const zapier = require('zapier-platform-core');
const App = require('../index');

const appTester = zapier.createAppTester(App);
const authData = { apiKey: 'test-key' };
const all = [
    ...Object.values(App.triggers).map((entry) => ({ ...entry, kind: 'trigger' })),
    ...Object.values(App.searches).map((entry) => ({ ...entry, kind: 'search' })),
    ...Object.values(App.creates).map((entry) => ({ ...entry, kind: 'create' })),
];
const visible = all.filter((entry) => !entry.display.hidden);
const inputs = all.flatMap(({ key, operation }) => (operation.inputFields || []).map((field) => ({ ...field, of: key })));
const texts = [...inputs, ...App.authentication.fields].filter((field) => field.helpText);
const SMALL_WORDS = new Set(['a', 'an', 'or', 'and', 'of', 'the', 'to', 'for']);

nock.disableNetConnect();
afterEach(() => nock.cleanAll());

describe('wording', () => {
    it('labels are in title case (D018)', () => {
        for (const label of [...visible.map((e) => e.display.label), ...inputs.map((f) => f.label)]) {
            for (const word of label.split(/[ -]/)) {
                assert.ok(SMALL_WORDS.has(word) || /^[A-Z(]/.test(word), label);
            }
        }
    });

    it('descriptions are sentences that start as Zapier expects (D021)', () => {
        const start = { trigger: /^Triggers when /, search: /^Finds /, create: /^[A-Z][a-z]+s / };
        for (const { kind, key, display } of visible) {
            assert.match(display.description, start[kind], key);
            assert.match(display.description, /\.$/, key);
        }
    });

    it('searches are called "Find ..."', () => {
        for (const { display } of Object.values(App.searches)) assert.match(display.label, /^Find /);
    });

    it('help texts link with HTTPS and do not repeat the label (D007, D008, D011, D025)', () => {
        for (const { helpText, label, key } of texts) {
            assert.notEqual(helpText.replace(/\.$/, ''), label, key);
            for (const [, url] of helpText.matchAll(/\]\(([^)]*)\)/g)) assert.match(url, /^https:\/\//, key);
        }
    });

    it('tells where to find the API Key (D002)', () => {
        assert.match(App.authentication.fields[0].helpText, /https:\/\/ui\.netlicensing\.io/);
    });
});

describe('fields', () => {
    it('every operation has a sample with an id, and output fields that cover it (D010, D012, D024)', () => {
        for (const { key, operation } of all) {
            assert.ok(operation.sample?.id, key);
            const declared = new Set(operation.outputFields.map((field) => field.key.split('[]')[0].split('__')[0]));
            for (const name of Object.keys(operation.sample)) assert.ok(declared.has(name), `${key}: ${name}`);
        }
    });

    it('tells where a search by number fails without it, if the field is not marked required', () => {
        // Find Licensee can search by email instead. Find Product was released with an optional number.
        for (const [key, { operation }] of Object.entries(App.searches).filter(([key]) => key !== 'find_licensee')) {
            const number = operation.inputFields.find((field) => field.key === 'number');
            if (number && !number.required) assert.match(number.helpText, /Enter the number/, key);
        }
    });

    it('offers a list for the numbers that an action needs (D004, D005)', () => {
        const actions = Object.values(App.creates).flatMap(({ key, operation }) => operation.inputFields.map((f) => ({ ...f, of: key })));
        const references = actions.filter((f) => /number$/i.test(f.key) && f.required);
        for (const field of references) {
            assert.ok(field.dynamic, `${field.of}.${field.key}`);
            assert.ok(App.triggers[field.dynamic.split('.')[0]], field.dynamic);
        }
    });

    it('never asks for credentials outside the authentication (D001)', () => {
        // Properties of a token or product, not credentials of the connection.
        // `privateKey` signs validation responses.
        const tokenProperties = new Set(['tokenType', 'apiKeyRole', 'privateKey', 'licenseeSecretMode', 'nodeSecretMode']);
        for (const { key, of } of inputs.filter((field) => !tokenProperties.has(field.key))) {
            assert.doesNotMatch(key, /apikey|password|secret|token/i, of);
        }
    });
});

// Zapier compares the static sample with real results (T004, T006, Z001): a
// result must hold every key of the sample, also when the entity has no value.
describe('results hold every key of the sample', () => {
    const bare = (type) => ({
        infos: { info: [] },
        items: {
            item: [{ type, list: [], property: [{ name: 'number', value: 'N1' }] }], pagenumber: '0', totalpages: '1', itemsnumber: '1', totalitems: '1',
        },
    });
    const cases = [
        ['triggers', 'new_product', 'Product'],
        ['triggers', 'new_licensee', 'Licensee'],
        ['triggers', 'license', 'License'],
        ['triggers', 'license_template', 'LicenseTemplate'],
        ['searches', 'find_product', 'Product'],
        ['searches', 'find_licensee', 'Licensee'],
        ['creates', 'create_product', 'Product'],
        ['creates', 'create_licensee', 'Licensee'],
        ['creates', 'create_license', 'License'],
        ['creates', 'set_licensee_active', 'Licensee'],
        ['creates', 'set_license_active', 'License'],
    ];

    for (const [group, key, type] of cases) {
        it(key, async () => {
            nock('https://go.netlicensing.io').get(/.*/).reply(200, bare(type)).post(/.*/).reply(200, bare(type));
            const { operation } = App[group][key];
            const result = [await appTester(operation.perform, { authData, inputData: { number: 'N1', active: true }, meta: { page: 0 } })].flat()[0];
            for (const name of Object.keys(operation.sample)) assert.ok(name in result, name);
        });
    }

    for (const key of ['licensee_created', 'license_created']) {
        it(`${key}, received and listed (D006)`, async () => {
            const type = key === 'licensee_created' ? 'Licensee' : 'License';
            nock('https://go.netlicensing.io').get(/.*/).times(2).reply(200, bare(type));
            const { operation } = App.triggers[key];
            const cleanedRequest = { entities: { [type]: [{ number: 'N1' }] } };
            for (const perform of [operation.perform, operation.performList]) {
                const [result] = await appTester(perform, { authData, cleanedRequest });
                for (const name of Object.keys(operation.sample)) assert.ok(name in result, name);
            }
        });
    }
});

describe('release', () => {
    // The notes are in the GitHub releases only. CONTRIBUTING.md adds the
    // version heading that `zapier-platform promote` needs while promoting.
    it('CHANGELOG.md links the GitHub releases', () => {
        const changelog = readFileSync(join(__dirname, '..', 'CHANGELOG.md'), 'utf8');
        assert.match(changelog, /https:\/\/github\.com\/Labs64\/NetLicensing-Zapier\/releases/);
    });
});

describe('help in the editor', () => {
    const field = (action, key) => App.creates[action].operation.inputFields.find((f) => f.key === key);

    it('says which licensing models use a license field', () => {
        for (const key of ['parentfeature', 'timeVolume', 'timeVolumePeriod', 'startDate', 'quantity', 'usedQuantity']) {
            assert.ok(field('create_license', key).helpText, key);
        }
    });

    it('says that a validation can change data', () => {
        assert.match(App.creates.validate_licensee.display.description, /Dry Run/);
    });
});

// NetLicensing did not call for licensees created through its API.
describe('a new licensee', () => {
    it('is only reported by webhook, and the trigger says what that misses', () => {
        assert.equal(App.triggers.licensee_created.operation.type, 'hook');
        assert.match(App.triggers.licensee_created.display.description, /through its API/);
    });
});
