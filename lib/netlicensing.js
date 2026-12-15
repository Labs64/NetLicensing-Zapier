// Everything that talks to netlicensing-client. No Zapier definitions here.
const { AsyncLocalStorage } = require('node:async_hooks');

// NetLicensing returns at most 100 entities per page.
const PAGE_SIZE = 100;
// A whole list must be read within Zapier's time limit.
const MAX_PAGES = 100;
const PAGES_AT_ONCE = 5;
const TIMEOUT_MS = 25000;

// The client turns text such as "007" or "false" into a number or a boolean. So
// keep what NetLicensing sent, for the length of one call.
const received = new AsyncLocalStorage();
const watched = new WeakSet();

const remember = (response) => {
    for (const { type, property } of response.data?.items?.item || []) {
        const values = Object.fromEntries(property.map(({ name, value }) => [name, value]));
        if (type === 'ProductModuleValidation') received.getStore()?.validations.push(values);
        else if (values.number) received.getStore()?.entities.set(values.number, values);
    }
    return response;
};

const AS_TYPE = { boolean: (value) => value === 'true', number: Number, integer: Number };

// The text NetLicensing sent, as the type each output field declares.
const asSent = (number, outputFields) => {
    const types = Object.fromEntries(outputFields.map(({ key, type }) => [key, type]));
    return Object.fromEntries(
        Object.entries(received.getStore()?.entities.get(number) || {})
            .map(([key, value]) => [key, AS_TYPE[types[key]]?.(value) ?? value]),
    );
};

// The same for the names and numbers of validated product modules.
const asSentModules = (modules) => {
    const same = (converted, text) => String(converted) === String(Number.isFinite(Number(text)) ? Number(text) : text);
    return modules.map((module) => {
        const sent = received.getStore()?.validations.find((v) => same(module.productModuleNumber, v.productModuleNumber));
        // A key that was not sent stays undefined and must not hide the client's.
        const { productModuleNumber = module.productModuleNumber, productModuleName = module.productModuleName } = sent || {};
        return JSON.parse(JSON.stringify({ ...module, productModuleNumber, productModuleName }));
    });
};

// The client's CommonJS entry is missing from the published package, so load
// its ES module build.
const load = async () => {
    const client = await import('netlicensing-client');
    const http = client.Service.getAxiosInstance();
    http.defaults.timeout = TIMEOUT_MS;
    if (!watched.has(http)) {
        http.interceptors.response.use(remember);
        watched.add(http);
    }
    return client;
};

const infoOf = (error) => {
    const info = error.response?.data?.infos?.info || [];
    return info.find((entry) => entry.type === 'ERROR') || {};
};

const toZapierError = (z, error) => {
    const status = error.response?.status;
    const { id, value } = infoOf(error);

    if (status === 401) {
        return new z.errors.ExpiredAuthError('NetLicensing rejected the API Key. Reconnect with a valid key.');
    }
    if (status === 403) {
        return new z.errors.Error(
            `${value || 'Access denied.'} Check that the role of your API Key allows this operation.`,
            'Forbidden',
            status,
        );
    }
    if (status === 429) {
        const delay = Number(error.response.headers?.['retry-after']) || 60;
        return new z.errors.ThrottledError('NetLicensing received too many requests.', delay);
    }
    // A plan limit, not a bug: e.g. "Feature 'NOTIFICATIONS' quota exceeded".
    if (status === 402) {
        return new z.errors.Error(
            `Your NetLicensing plan does not allow this. ${value || error.message}`,
            id || 'PaymentRequired',
            status,
        );
    }
    return new z.errors.Error(value || error.message, id || error.code || 'NetLicensingError', status);
};

// Runs `operation(client, context)` with the user's API Key.
const call = async (z, bundle, operation) => {
    const client = await load();
    const context = client.Context();
    context.setSecurityMode(client.Constants.SecurityMode.APIKEY_IDENTIFICATION);
    context.setApiKey(bundle.authData.apiKey);

    try {
        return await received.run({ entities: new Map(), validations: [] }, () => operation(client, context));
    } catch (error) {
        if (error instanceof InputError) throw new z.errors.Error(error.message, error.code, 400);
        if (!error.isAxiosError) throw error;
        throw toZapierError(z, error);
    }
};

// Plain data with the `id` Zapier needs to tell records apart.
// Zapier compares results with the static sample, so an entity without a value
// for an output field holds null there.
// Some dates, such as a licensee's consentTimestamp, come as
// "2026-09-25 12:38:31.499", with no time zone. Zapier needs ISO-8601 with one
// (D023). NetLicensing's own dates, such as startDate, are UTC, so these are too.
const NAIVE_DATE_TIME = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d(?:\.\d+)?)$/;
const withTimeZone = (record) => Object.fromEntries(
    Object.entries(record).map(([key, value]) => [key, typeof value === 'string' ? value.replace(NAIVE_DATE_TIME, '$1T$2Z') : value]),
);

const toRecord = (entity, outputFields) => withTimeZone({
    ...Object.fromEntries(outputFields.map(({ key }) => [key, null])),
    id: entity.number,
    ...JSON.parse(JSON.stringify(entity)),
    ...asSent(entity.number, outputFields),
});

// What a dropdown shows: names are optional and need not be unique.
const withLabel = (records) => records.map((record) => ({
    ...record, label: record.name ? `${record.name} (${record.number})` : record.number,
}));

// One page of a list.
const listPage = async (service, context, outputFields, page = 0) => {
    const result = await service.list(context, `page=${page};items=${PAGE_SIZE}`);
    return { records: Array.from(result, (entity) => toRecord(entity, outputFields)), pages: result.getTotalPages() };
};

const isNotFound = (error) => error.isAxiosError && infoOf(error).id === 'NotFoundException';

// The client puts a number into the URL path and leaves these as they are, so a
// number from a form or an e-mail could reach another endpoint.
const UNSAFE_IN_PATH = /[/?#]|^\.\.?$/;

// What the user entered, or has in the account, cannot be handled.
class InputError extends Error {
    constructor(message, code = 'InvalidNumber') {
        super(message);
        this.code = code;
    }
}

const assertSafeNumber = (number, name = 'number') => {
    if (!number) throw new InputError(`Enter a ${name}.`);
    if (UNSAFE_IN_PATH.test(number)) {
        throw new InputError('A number that is "." or "..", or holds "/", "?" or "#", cannot be used here.');
    }
};

// The API sorts by number, not by creation date, so a new entity can be on any
// page. A list too long to read is an error: reading part of it would miss
// entries, and "Find or Create" would then create duplicates.
const listAll = async (service, context, outputFields, advice = '') => {
    const first = await listPage(service, context, outputFields);
    if (first.pages > MAX_PAGES) {
        const message = `Your account has more than ${MAX_PAGES * PAGE_SIZE} entries, too many to read in one step. ${advice}`;
        throw new InputError(message.trim(), 'ListTooLong');
    }
    const records = [...first.records];
    for (let page = 1; page < first.pages; page += PAGES_AT_ONCE) {
        const batch = Array.from(
            { length: Math.min(PAGES_AT_ONCE, first.pages - page) },
            (unused, offset) => listPage(service, context, outputFields, page + offset),
        );
        for (const result of await Promise.all(batch)) records.push(...result.records);
    }
    return records;
};

// A search that finds nothing returns an empty list, so that "find or create" works.
const findByNumber = async (service, context, outputFields, number, name) => {
    assertSafeNumber(number, name);
    try {
        return [toRecord(await service.get(context, number), outputFields)];
    } catch (error) {
        if (isNotFound(error)) return [];
        throw error;
    }
};

// NetLicensing stores anything but "true" as no, so a value mapped from a
// previous step, such as "Yes" or "0", is translated, and anything else refused.
const YES_OR_NO = {
    true: 'true', yes: 'true', 1: 'true', false: 'false', no: 'false', 0: 'false',
};
const toYesOrNo = (value, name) => {
    const answer = YES_OR_NO[String(value ?? '').trim().toLowerCase()];
    if (!answer) throw new InputError(`Choose Yes or No for ${name}.`, 'InvalidYesOrNo');
    return answer;
};

// The input fields the user filled in, Yes or No as NetLicensing reads it. With
// `cleanInputData` off (index.js), this is what keeps blank fields out of a request.
const pick = (inputData, fields) => Object.fromEntries(
    fields
        .map(({ key }) => [key, inputData[key]])
        .filter(([, value]) => value !== undefined && value !== null && value !== '')
        .map(([key, value]) => {
            const { type, label } = fields.find((field) => field.key === key);
            return [key, type === 'boolean' ? toYesOrNo(value, label) : value];
        }),
);

module.exports = {
    call, toRecord, listPage, listAll, findByNumber, assertSafeNumber, isNotFound, pick, withLabel, asSentModules, toYesOrNo,
};
