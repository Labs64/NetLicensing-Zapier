// The Zapier steps that work the same way for every resource.
const {
    InputError, call, pick, customOf, recordsOf, listPage, listUpTo, findByNumber, assertSafeNumber, assertNotEmptied,
    withLabel,
} = require('./netlicensing');

const lower = (resource) => resource.noun.toLowerCase();
const idField = { key: 'id', label: 'ID', type: 'string' };

const customProperties = {
    key: 'customProperties', label: 'Custom Properties', dict: true, helpText: 'Any other property, by name. An empty value clears it.',
};

// The entity a step works on, picked from a list.
const numberField = (resource) => ({
    key: 'number', label: `${resource.noun} Number`, type: 'string', required: true, dynamic: `${resource.dropdown}.number.label`,
    ...(resource.numberHelp && { helpText: resource.numberHelp }),
});

// The entities a new one belongs to.
const parentFields = (resource, required) => (resource.parents || []).map((parent) => ({
    ...parent, type: 'string', required,
}));

const operation = (resource, inputFields, perform, sample = resource.sample, outputFields = resource.outputFields) => ({
    ...(resource.groups && inputFields.some((field) => field.group) ? { inputFieldGroups: resource.groups.filter((group) => inputFields.some((field) => field.group === group.key)) } : {}),
    inputFields,
    perform,
    sample,
    outputFields,
});

// One step: `run(api, inputData, bundle)` does the work.
const step = (key, noun, label, description, definition, run) => ({
    key,
    noun,
    display: { label, description },
    operation: { ...definition, perform: (z, bundle) => call(z, bundle, (api) => run(api, bundle.inputData, bundle)) },
});

// The request body from a form, with the names the API uses.
const bodyOf = (resource, inputData, fields) => {
    const picked = pick(inputData, fields);
    const renamed = Object.entries(picked).map(([key, value]) => [resource.rename?.[key] || key, value]);
    return { ...customOf(inputData), ...Object.fromEntries(renamed) };
};

const first = (resource, body) => recordsOf(resource, body)[0];

const find = (resource) => step(
    `find_${resource.key}`,
    resource.noun,
    `Find ${resource.noun}`,
    `Finds a ${lower(resource)} by its number.`,
    operation(resource, [numberField(resource)]),
    (api, inputData) => findByNumber(api, resource, inputData.number, `${resource.noun} Number`),
);

// Zapier's searches return records, so a list is one record that holds them.
const listOutputs = (resource) => [
    idField,
    { key: 'count', label: 'Count', type: 'integer' },
    ...resource.outputFields.filter(({ key }) => !key.includes('[]')).map((field) => ({ ...field, key: `results[]${field.key}` })),
];

const asList = (resource, records) => (records.length === 0 ? [] : [{ id: resource.pluralKey, count: records.length, results: records }]);

const listSample = (resource) => ({ id: resource.pluralKey, count: 1, results: [resource.sample] });

const limitField = {
    key: 'limit', label: 'Limit', type: 'integer', default: '100', helpText: 'The most results to return, up to 1000. Each 100 are one API call.',
};

const sortFields = [
    {
        key: 'sortorder', label: 'Sort By', type: 'string', helpText: 'Property to sort by; the number if empty. NetLicensing rejects a property it cannot sort by.',
    },
    {
        key: 'sortdirection', label: 'Sort Direction', type: 'string', choices: { ASC: 'Ascending', DESC: 'Descending' },
    },
];

const customFilters = {
    key: 'customFilters', label: 'Custom Filters', dict: true, helpText: 'Only entries that have exactly this value, by property name.',
};

// `scope` holds the filters of this resource; transactions cannot be sorted.
const findMany = (resource, { scope = [], sortable = true } = {}) => {
    const filters = [...scope, ...(sortable ? sortFields : [])];
    return step(
        `find_${resource.pluralKey}`,
        resource.noun,
        `Find ${resource.plural}`,
        `Finds several ${resource.plural.toLowerCase()} and returns them as a list.`,
        operation(resource, [...filters, limitField, customFilters], undefined, listSample(resource), listOutputs(resource)),
        async (api, inputData, bundle) => {
            assertNotEmptied(bundle, scope);
            const records = await listUpTo(api, resource, pick(inputData, filters), inputData.limit || undefined, inputData.customFilters);
            return asList(resource, resource.listMask ? records.map(resource.listMask) : records);
        },
    );
};

// A list without pages or filters of its own, narrowed here to one code or name.
const findAll = (resource) => step(
    `find_${resource.pluralKey}`,
    resource.noun,
    `Find ${resource.plural}`,
    `Finds the ${resource.plural.toLowerCase()} NetLicensing knows.`,
    operation(resource, [{
        key: 'match', label: resource.matchLabel, type: 'string', helpText: 'Returns only the entry whose code or name equals this value, ignoring case; all of them if empty.',
    }], undefined, listSample(resource), listOutputs(resource)),
    async (api, { match }) => {
        const { records } = await listPage(api, resource);
        const wanted = String(match ?? '').trim().toLowerCase();
        const matching = (value) => String(value ?? '').toLowerCase() === wanted;
        return asList(resource, wanted ? records.filter((record) => matching(record.code) || matching(record.name)) : records);
    },
);

const create = (resource) => {
    const fields = [...parentFields(resource, true), ...resource.fields, customProperties];
    return step(
        `create_${resource.key}`,
        resource.noun,
        `Create ${resource.noun}`,
        `Creates a new ${lower(resource)}.`,
        operation(resource, fields),
        async (api, inputData) => {
            const body = bodyOf(resource, inputData, fields);
            // The API stores an empty "active" as no, so leave nothing to chance.
            if (resource.activeByDefault) body.active ??= 'true';
            for (const [key, value] of Object.entries(resource.required || {})) body[key] ??= value;
            resource.guard?.(body);
            return first(resource, await api.send('post', resource.path, body));
        },
    );
};

// Help written for Create says what is required, or filled in for an empty
// field. An update keeps what an empty field holds.
const forUpdate = (field) => {
    const kept = Object.fromEntries(Object.entries(field).filter(([name]) => name !== 'required' && name !== 'default'));
    if (kept.helpText) {
        kept.helpText = kept.helpText
            .replace(/ \(required\)/g, '')
            .replace(/ (?:Generated by NetLicensing|Taken from the template) if empty\./g, '')
            .replace(/; days if empty/g, '');
    }
    return kept;
};

const update = (resource) => {
    const editable = [
        ...parentFields(resource, false),
        // Every field is optional here, and none has a default that would be sent.
        ...resource.fields.filter((field) => field.key !== 'number').map(forUpdate),
    ];
    const newNumber = resource.fixedNumber ? [] : [{ key: 'newNumber', label: 'New Number', type: 'string' }];
    return step(
        `update_${resource.key}`,
        resource.noun,
        `Update ${resource.noun}`,
        `Updates a ${lower(resource)}: only the fields you fill in are changed.`,
        operation(resource, [numberField(resource), ...newNumber, ...editable, customProperties]),
        async (api, inputData) => {
            assertSafeNumber(inputData.number, `${resource.noun} Number`);
            const body = bodyOf(resource, inputData, editable);
            if (inputData.newNumber) body.number = inputData.newNumber;
            if (Object.keys(body).length === 0) throw new InputError('Fill in at least one field to change.');
            resource.tidy?.(body);
            resource.guard?.(body);
            return first(resource, await api.send('post', `${resource.path}/${inputData.number}`, body));
        },
    );
};

const deletedSample = (resource) => ({ id: resource.sample.number, number: resource.sample.number, deleted: true });

const remove = (resource) => {
    const cascade = resource.cascade ? [{
        key: 'forceCascade', label: 'Force Cascade', type: 'boolean', helpText: 'Also deletes everything that depends on it.',
    }] : [];
    const warning = {
        key: 'warning', label: 'Warning', type: 'copy', helpText: 'Deleting cannot be undone.',
    };
    return step(
        `delete_${resource.key}`,
        resource.noun,
        `Delete ${resource.noun}`,
        `Deletes a ${lower(resource)}. This cannot be undone.`,
        operation(resource, [warning, numberField(resource), ...cascade], undefined, deletedSample(resource), [
            idField, { key: 'number', label: 'Number' }, { key: 'deleted', label: 'Deleted', type: 'boolean' },
        ]),
        async (api, inputData) => {
            const { number } = inputData;
            assertSafeNumber(number, `${resource.noun} Number`);
            const params = resource.cascade ? { forceCascade: pick(inputData, cascade).forceCascade || 'false' } : {};
            await api.send('delete', `${resource.path}/${number}`, params);
            return { id: number, number, deleted: true };
        },
    );
};

const toggle = (resource, active) => {
    const verb = active ? 'Activate' : 'Deactivate';
    return step(
        `${verb.toLowerCase()}_${resource.key}`,
        resource.noun,
        `${verb} ${resource.noun}`,
        `${verb}s a ${lower(resource)}.`,
        operation(resource, [numberField(resource)]),
        async (api, { number }) => {
            assertSafeNumber(number, `${resource.noun} Number`);
            return first(resource, await api.send('post', `${resource.path}/${number}`, { active: String(active) }));
        },
    );
};

// Hidden: fills the dropdowns of a number field, a page at a time.
const dropdown = (resource, key = resource.dropdown) => ({
    key,
    noun: resource.noun,
    display: { label: `New ${resource.noun} (List)`, description: `Triggers when a new ${lower(resource)} is listed.`, hidden: true },
    operation: {
        canPaginate: !resource.singlePage,
        perform: (z, bundle) => call(z, bundle, async (api) => {
            const page = bundle.meta?.page;
            // NetLicensing gives the same entries for every page of such a list.
            if (resource.singlePage && page > 0) return [];
            const lists = await Promise.all((resource.dropdownFilters || [{}]).map(
                (filter) => listPage(api, resource, page, filter, resource.inDropdown),
            ));
            const records = lists.flatMap((list) => list.records);
            // Several lists are one list again, in the order NetLicensing sorts by.
            if (lists.length > 1) records.sort((a, b) => String(a.number).localeCompare(String(b.number)));
            return withLabel(records, resource.label);
        }),
        sample: { ...resource.sample, label: resource.label ? resource.label(resource.sample) : resource.sample.name || resource.sample.number },
        outputFields: [...resource.outputFields, { key: 'label', label: 'Name and Number' }],
    },
});

module.exports = {
    idField, step, operation, numberField, customProperties, find, findMany, findAll, create, update, remove, toggle, dropdown,
};
