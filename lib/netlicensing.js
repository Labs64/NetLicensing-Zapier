// Everything that talks to netlicensing-client. No Zapier definitions here.

// NetLicensing returns at most 100 entities per page.
const PAGE_SIZE = 100;
// A polling trigger must finish within Zapier's time limit.
const MAX_PAGES = 100;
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
    return new z.errors.Error(value || error.message, id || error.code || 'NetLicensingError', status);
};

// Runs `operation(client, context)` with the user's API Key.
const call = async (z, bundle, operation) => {
    const client = await load();
    const context = client.Context();
    context.setSecurityMode(client.Constants.SecurityMode.APIKEY_IDENTIFICATION);
    context.setApiKey(bundle.authData.apiKey);

    try {
        return await operation(client, context);
    } catch (error) {
        if (!error.isAxiosError) throw error;
        throw toZapierError(z, error);
    }
};

// Plain data with the `id` Zapier needs to tell records apart.
const toRecord = (entity) => ({ id: entity.number, ...JSON.parse(JSON.stringify(entity)) });

const isNotFound = (error) => error.isAxiosError && infoOf(error).id === 'NotFoundException';

// The client puts a number into the URL path and leaves these as they are, so a
// number from a form or an e-mail could reach another endpoint.
const UNSAFE_IN_PATH = /[/?#]|^\.\.?$/;

const assertSafeNumber = (number) => {
    if (UNSAFE_IN_PATH.test(number)) {
        throw new Error('A number that is "." or "..", or holds "/", "?" or "#", cannot be used here.');
    }
};

// The API sorts by number, not by creation date, so a new entity can be on any page.
const listAll = async (service, context) => {
    const records = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
        const result = await service.list(context, `page=${page};items=${PAGE_SIZE}`);
        records.push(...Array.from(result, toRecord));
        if (!result.hasNext()) break;
    }
    return records;
};

// A search that finds nothing returns an empty list, so that "find or create" works.
const findByNumber = async (service, context, number) => {
    assertSafeNumber(number);
    try {
        return [toRecord(await service.get(context, number))];
    } catch (error) {
        if (isNotFound(error)) return [];
        throw error;
    }
};

// The input fields the user filled in.
const pick = (inputData, fields) => Object.fromEntries(
    fields
        .map(({ key }) => [key, inputData[key]])
        .filter(([, value]) => value !== undefined && value !== null && value !== ''),
);

module.exports = {
    call, toRecord, listAll, findByNumber, assertSafeNumber, isNotFound, pick,
};
