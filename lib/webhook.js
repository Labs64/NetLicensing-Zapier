// A trigger that NetLicensing calls when something happens, instead of Zapier
// asking on a schedule.
const {
    call, listPage, findByNumber, isNotFound, assertSafeNumber,
} = require('./netlicensing');

// The standard payload of NetLicensing, which names the event and the entity.
const PAYLOAD = '{$}';

const readPayload = (bundle) => {
    if (bundle.cleanedRequest?.entities) return bundle.cleanedRequest.entities;
    try {
        return JSON.parse(bundle.rawRequest.content).entities;
    } catch {
        return undefined;
    }
};

// `event` is the NetLicensing event, `type` the entity it is about.
// `missing` is what to tell the user when the payload does not name the entity.
const webhook = ({
    event, type, outputFields, missing = 'NetLicensing sent a payload without a number.',
}) => {
    const service = (client) => client[`${type}Service`];

    return {
        type: 'hook',
        performSubscribe: (z, bundle) => call(z, bundle, async ({ Notification, NotificationService }, context) => {
            const notification = Notification({
                name: `Zapier ${event}`, active: true, protocol: 'WEBHOOK', events: [event], endpoint: bundle.targetUrl, payload: PAYLOAD,
            });
            const { number } = await NotificationService.create(context, notification);
            return { number };
        }),
        performUnsubscribe: (z, bundle) => call(z, bundle, async ({ NotificationService }, context) => {
            const { number } = bundle.subscribeData;
            assertSafeNumber(number);
            try {
                await NotificationService.delete(context, number);
            } catch (error) {
                if (!isNotFound(error)) throw error;
            }
            return {};
        }),
        // The payload only says which entity changed. Reading it from the API
        // gives the same fields as the searches, and nothing a caller made up.
        perform: (z, bundle) => call(z, bundle, async (client, context) => {
            const entities = readPayload(bundle);
            const number = entities?.[type]?.[0]?.number;
            const received = entities?.Event?.[0]?.name;
            if (received && received !== event) return [];
            if (!number) {
                throw new z.errors.Error(missing, 'InvalidPayload', 400);
            }
            return findByNumber(service(client), context, outputFields, number);
        }),
        // Samples for the editor: one page is enough.
        performList: (z, bundle) => call(z, bundle, async (client, context) => (
            (await listPage(service(client), context, outputFields)).records
        )),
    };
};

module.exports = webhook;
