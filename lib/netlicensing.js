// Everything that talks to NetLicensing, through netlicensing-client. No Zapier
// definitions here.

// NetLicensing returns at most 100 entities per page.
const PAGE_SIZE = 100;
// A whole list must be read within Zapier's time limit.
const MAX_PAGES = 100;
const PAGES_AT_ONCE = 5;
const DEFAULT_LIMIT = 100;
// A search returns its list as one record: more would not fit in the time limit.
const MAX_LIMIT = 1000;
const TIMEOUT_MS = 25000;

// The client's CommonJS entry is missing from the published package, so load
// its ES module build.
const load = async () => {
    const client = await import('netlicensing-client');
    client.Service.getAxiosInstance().defaults.timeout = TIMEOUT_MS;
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

// What the user entered, or has in the account, cannot be handled.
class InputError extends Error {
    constructor(message, code = 'InvalidInput') {
        super(message);
        this.code = code;
    }
}

// The requests of one step. The client encodes the parameters, and repeats one
// that holds a list.
const connect = (client, context, apiKey) => ({
    send: async (method, path, params) => (await client.Service.request(context, method, path, params)).data || {},
    // The client only asks for JSON, and this endpoint answers 404 to that.
    html: async (path, params) => String((await client.Service.getAxiosInstance().request({
        method: 'get',
        url: `${context.getBaseUrl()}/${path}`,
        params,
        responseType: 'text',
        headers: { Accept: 'text/html', Authorization: `Basic ${Buffer.from(`apiKey:${apiKey}`).toString('base64')}` },
    })).data),
});

// Runs `operation(api)` with the user's API Key.
const call = async (z, bundle, operation) => {
    const client = await load();
    const context = client.Context();
    context.setSecurityMode(client.Constants.SecurityMode.APIKEY_IDENTIFICATION);
    context.setApiKey(bundle.authData.apiKey);

    try {
        return await operation(connect(client, context, bundle.authData.apiKey));
    } catch (error) {
        if (error instanceof InputError) throw new z.errors.Error(error.message, error.code, 400);
        if (!error.isAxiosError) throw error;
        throw toZapierError(z, error);
    }
};

// NetLicensing sends every value as text. This reads the parts that no output
// field describes, such as the modules of a validation, the way
// netlicensing-client does: released versions returned them so.
const loose = (value) => {
    if (value === 'true' || value === 'false') return value === 'true';
    if (value === 'null' || value === null) return null;
    const text = String(value).trim();
    if (text && Number.isFinite(Number(text))) return Number(text);
    if (!/^(\{[^]*\}|\[[^]*\])$/.test(text)) return value;
    try {
        return JSON.parse(text);
    } catch {
        return value;
    }
};

// Names that differ between NetLicensing and the output fields.
const RENAMED = { datecreated: 'dateCreated', dateclosed: 'dateClosed', 'paypal.subject': 'paypalSubject' };
const LIST_NAMES = { discount: 'discounts' };
// Identifiers and names stay as sent, even when they look like a number.
const TEXT = /(number|name)$/i;

const looseProperties = (properties) => Object.fromEntries(
    (properties || []).map(({ name, value }) => [name, TEXT.test(name) ? value : loose(value)]),
);

// Adds an entry to the list `name`. A property of the same name, such as a
// custom "discounts" or a feature numbered "valid", keeps it, and the list is
// then `<name>List`.
const collect = (values, name, entry) => {
    const key = name in values && !Array.isArray(values[name]) ? `${name}List` : name;
    (values[key] ||= []).push(entry);
};

// A list of a response, and the lists inside it.
const listOf = ({ property, list }) => {
    const values = looseProperties(property);
    for (const entry of list || []) collect(values, entry.name || 'list', listOf(entry));
    return values;
};

// One item of a response as plain data: its properties as sent, and its lists.
const entityOf = ({ property, list }) => {
    const entity = Object.fromEntries((property || []).map(({ name, value }) => [RENAMED[name] || name, value]));
    for (const entry of list || []) {
        const key = LIST_NAMES[entry.name] || entry.name || 'list';
        collect(entity, key, listOf(entry));
    }
    return entity;
};

const rawItems = (body, type) => (body.items?.item || []).filter((entry) => entry.type === type);

// Every value of an item, and its lists by name, however deep.
const deepLoose = ({ property, list }) => {
    const values = Object.fromEntries((property || []).map(({ name, value }) => [name, loose(value)]));
    for (const entry of list || []) collect(values, entry.name, deepLoose(entry));
    return values;
};

// A validated product module. Its number and name stay as sent.
const moduleOf = (item) => ({
    ...deepLoose(item),
    ...Object.fromEntries((item.property || [])
        .filter(({ name }) => name === 'productModuleNumber' || name === 'productModuleName')
        .map(({ name, value }) => [name, value])),
});
const itemsOf = (body, type) => rawItems(body, type).map(entityOf);

const AS_TYPE = { boolean: (value) => value === 'true', number: Number, integer: Number };

// Some dates, such as a licensee's consentTimestamp, come as
// "2026-09-25 12:38:31.499", with no time zone. Zapier needs ISO-8601 with one
// (D023). NetLicensing's own dates, such as startDate, are UTC, so these are too.
const NAIVE_DATE_TIME = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d(?:\.\d+)?)$/;
const withTimeZone = (value) => (typeof value === 'string' ? value.replace(NAIVE_DATE_TIME, '$1T$2Z') : value);

// Plain data with the `id` Zapier needs to tell records apart.
// Zapier compares results with the static sample, so an entity without a value
// for an output field holds null there.
const toRecord = (entity, outputFields) => {
    const types = Object.fromEntries(outputFields.map(({ key, type }) => [key, type]));
    const typed = (key, value) => {
        const convert = AS_TYPE[types[key]];
        if (!convert || typeof value !== 'string') return withTimeZone(value);
        if (value === '') return null;
        const converted = convert(value);
        return Number.isNaN(converted) ? value : converted;
    };
    return {
        ...Object.fromEntries(outputFields.filter(({ key }) => !key.includes('[]')).map(({ key }) => [key, null])),
        id: entity.number ?? entity.name,
        ...Object.fromEntries(Object.entries(entity).map(([key, value]) => [key, typed(key, value)])),
    };
};

// A record of a resource, without what it must not show.
const recordOf = (resource, entity) => {
    const record = toRecord(entity, resource.outputFields);
    return resource.mask ? resource.mask(record) : record;
};

const recordsOf = (resource, body) => itemsOf(body, resource.type).map((entity) => recordOf(resource, entity));

// What a dropdown shows: names are optional and need not be unique.
const withLabel = (records, label) => records.map((record) => {
    const value = record.number ?? record.name;
    const text = record.name && record.number ? `${record.name} (${record.number})` : value;
    return { ...record, label: label ? label(record) : text };
});

// The client puts a number into the URL path and leaves these as they are, so a
// number from a form or an e-mail could reach another endpoint.
const UNSAFE_IN_PATH = /[/?#]|^\.\.?$/;

const assertSafeNumber = (number, name = 'number') => {
    if (!number) throw new InputError(`Enter a ${name}.`, 'InvalidNumber');
    if (UNSAFE_IN_PATH.test(number)) {
        throw new InputError('A number that is "." or "..", or holds "/", "?" or "#", cannot be used here.', 'InvalidNumber');
    }
};

// ";" separates filters: in a value it could widen a list past its scope.
const encodeFilter = (filter) => Object.entries(filter).map(([key, value]) => {
    if (/[;=]/.test(key) || String(value).includes(';')) {
        throw new InputError(`The filter "${key}" must not contain ";".`, 'InvalidFilter');
    }
    return `${key}=${value}`;
}).join(';');

// NetLicensing documents no filters besides paging and sorting, and ignores
// some, so a custom filter is compared with the record a step returns, or one
// that a previous step returned: 10 matches "10.00", and either form of a date.
const sameValue = (actual, wanted) => {
    const expected = String(wanted ?? '').trim();
    if (typeof actual === 'boolean' || actual === 'true' || actual === 'false') {
        return String(actual) === YES_OR_NO[expected.toLowerCase()];
    }
    if (typeof actual === 'number') return expected !== '' && Number(expected) === actual;
    return String(actual).trim() === withTimeZone(expected);
};

const hasValues = (wanted) => (record) => wanted.every(([name, value]) => {
    const actual = record[RENAMED[name] || name];
    return actual !== undefined && actual !== null && sameValue(actual, value);
});

// NetLicensing answers a list under a number that does not exist with this.
const isUnknownParent = (error) => error.isAxiosError && infoOf(error).id === 'FilterValueEntityNotFound';

// One page of a list, counted from 0. `keep` drops entries.
const listPage = async (api, resource, page = 0, filter = {}, keep = () => true) => {
    const params = resource.unpaged ? {} : { filter: encodeFilter({ ...filter, page, items: PAGE_SIZE }) };
    let body;
    try {
        body = await api.send('get', resource.path, params);
    } catch (error) {
        if (isUnknownParent(error)) return { records: [], pages: 1 };
        throw error;
    }
    const records = recordsOf(resource, body).filter(keep);
    return { records, pages: Number(body.items?.totalpages) || 1 };
};

// The records of `count` pages from `from`, asked for at the same time.
const readPages = async (api, resource, from, count, filter, keep) => (await Promise.all(
    Array.from({ length: count }, (unused, offset) => listPage(api, resource, from + offset, filter, keep)),
)).flatMap(({ records }) => records);

const tooLong = (advice = '') => new InputError(
    `Your account has more than ${MAX_PAGES * PAGE_SIZE} entries, too many to read in one step. ${advice}`.trim(),
    'ListTooLong',
);

// The API sorts by number, not by creation date, so a new entity can be on any
// page. A list too long to read is an error: reading part of it would miss
// entries, and "Find or Create" would then create duplicates.
const listAll = async (api, resource, advice) => {
    const first = await listPage(api, resource);
    if (first.pages > MAX_PAGES) throw tooLong(advice);
    const records = [...first.records];
    for (let page = 1; page < first.pages; page += PAGES_AT_ONCE) {
        records.push(...await readPages(api, resource, page, Math.min(PAGES_AT_ONCE, first.pages - page)));
    }
    return records;
};

// The first `limit` records of a list that have the values of `custom`.
const listUpTo = async (api, resource, filter, limit = DEFAULT_LIMIT, custom = {}) => {
    const wanted = Number(limit);
    if (!Number.isInteger(wanted) || wanted < 1 || wanted > MAX_LIMIT) {
        throw new InputError(`Set the Limit to a whole number from 1 to ${MAX_LIMIT}.`, 'InvalidLimit');
    }
    const named = Object.entries(custom).filter(([name]) => name);
    const keep = named.length > 0 ? hasValues(named) : undefined;
    const first = await listPage(api, resource, 0, filter, keep);
    const records = [...first.records];
    // Entries that do not match are dropped, so any page may hold the next one.
    if (keep && records.length < wanted && first.pages > MAX_PAGES) throw tooLong();
    let page = 1;
    while (page < first.pages && records.length < wanted) {
        const needed = keep ? PAGES_AT_ONCE : Math.ceil((wanted - records.length) / PAGE_SIZE);
        const count = Math.min(PAGES_AT_ONCE, needed, first.pages - page);
        records.push(...await readPages(api, resource, page, count, filter, keep));
        page += count;
    }
    return records.slice(0, wanted);
};

const isNotFound = (error) => error.isAxiosError && infoOf(error).id === 'NotFoundException';

// A search that finds nothing returns an empty list, so that "find or create"
// works. A resource can name other answers that mean the same.
const findByNumber = async (api, resource, number, name) => {
    assertSafeNumber(number, name);
    try {
        return recordsOf(resource, await api.send('get', `${resource.path}/${number}`));
    } catch (error) {
        if (isNotFound(error) || (error.isAxiosError && resource.isMissing?.(infoOf(error)))) return [];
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

const isBlank = (value) => value === undefined || value === null || value === '';

// A search narrowed by a value from an earlier step that turns out empty would
// return everything instead, such as the licenses of every customer.
// `inputDataRaw` holds what was put in the field, before it was filled in.
const assertNotEmptied = ({ inputData, inputDataRaw }, fields) => {
    for (const { key, label } of fields) {
        if (isBlank(inputData[key]) && String(inputDataRaw?.[key] ?? '').trim()) {
            throw new InputError(`${label} is empty: the value it is filled from holds nothing, and without it the search would not be narrowed.`, 'EmptyFilter');
        }
    }
};

// The lists that the API takes as one value, comma-separated. It takes the
// others as a repeated parameter.
const COMMA_SEPARATED = new Set(['licenseTemplateNumbers', 'events']);

// The input fields the user filled in, Yes or No as NetLicensing reads it. With
// `cleanInputData` off (index.js), this is what keeps blank fields out of a request.
const pick = (inputData, fields) => Object.fromEntries(
    fields
        .filter((field) => !field.dict && !field.children && field.type !== 'copy')
        .flatMap(({ key, type, label }) => {
            let value = inputData[key];
            if (Array.isArray(value)) {
                const entries = value.filter((entry) => !isBlank(entry));
                if (entries.length === 0) return [];
                value = COMMA_SEPARATED.has(key) ? entries.join(',') : entries;
            }
            if (isBlank(value)) return [];
            return [[key, type === 'boolean' ? toYesOrNo(value, label) : value]];
        }),
);

// The "Custom Properties" of a form. An empty value is sent: it clears.
const customOf = (inputData) => Object.fromEntries(
    Object.entries(inputData.customProperties || {}).filter(([name, value]) => name && value !== undefined && value !== null),
);

module.exports = {
    InputError,
    assertNotEmptied,
    call,
    entityOf,
    rawItems,
    moduleOf,
    itemsOf,
    loose,
    looseProperties,
    toRecord,
    recordOf,
    recordsOf,
    withLabel,
    assertSafeNumber,
    encodeFilter,
    listPage,
    listAll,
    listUpTo,
    findByNumber,
    isNotFound,
    toYesOrNo,
    pick,
    customOf,
};
