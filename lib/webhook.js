// A trigger that NetLicensing calls when something happens, instead of Zapier
// asking on a schedule.
const {
    call, listPage, findByNumber, isNotFound, assertSafeNumber, itemsOf,
} = require('./netlicensing');
const notification = require('./notification');

// The standard payload of NetLicensing, which names the event and the entity.
const PAYLOAD = '{$}';

const readBody = (bundle) => {
    if (bundle.cleanedRequest?.entities) return bundle.cleanedRequest;
    try {
        return JSON.parse(bundle.rawRequest.content);
    } catch {
        return {};
    }
};

// `event` is the NetLicensing event, `resource` the entity it is about.
// `missing` is what to tell the user when the payload does not name the entity.
// `extend` adds what only the payload tells, and `order` sorts the test records.
const webhook = ({
    event, resource, missing = 'NetLicensing sent a payload without a number.', extend = (record) => record,
    order = (records) => records,
}) => ({
    type: 'hook',
    performSubscribe: (z, bundle) => call(z, bundle, async (api) => {
        const body = await api.send('post', notification.path, {
            name: `Zapier ${event}`, active: 'true', protocol: 'WEBHOOK', events: event, endpoint: bundle.targetUrl, payload: PAYLOAD,
        });
        return { number: itemsOf(body, notification.type)[0].number };
    }),
    performUnsubscribe: (z, bundle) => call(z, bundle, async (api) => {
        const { number } = bundle.subscribeData;
        assertSafeNumber(number);
        try {
            await api.send('delete', `${notification.path}/${number}`);
        } catch (error) {
            if (!isNotFound(error)) throw error;
        }
        return {};
    }),
    // The payload only says which entity changed. Reading it from the API
    // gives the same fields as the searches, not what a caller claims.
    perform: (z, bundle) => call(z, bundle, async (api) => {
        const body = readBody(bundle);
        const number = body.entities?.[resource.type]?.[0]?.number;
        const received = body.entities?.Event?.[0]?.name;
        if (received && received !== event) return [];
        if (!number) throw new z.errors.Error(missing, 'InvalidPayload', 400);
        return (await findByNumber(api, resource, number)).map((record) => extend(record, body));
    }),
    // Samples for the editor: one page is enough.
    performList: (z, bundle) => call(z, bundle, async (api) => (
        order((await listPage(api, resource)).records.map((record) => extend(record, {})))
    )),
});

module.exports = webhook;
