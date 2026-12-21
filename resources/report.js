const steps = require('../lib/steps');
const {
    assertSafeNumber, encodeFilter, rawItems, looseProperties,
} = require('../lib/netlicensing');

const REPORTS = {
    'requests-day': 'Requests per Day',
    'licenses-revenue-day': 'Licenses and Revenue per Day',
    'revenue-license-type': 'Revenue per License Type',
};

const findReport = steps.step(
    'find_report',
    'Report',
    'Find Report Data',
    'Finds the data of a chart report.',
    {
        inputFields: [
            {
                key: 'reportName', label: 'Report', type: 'string', required: true, choices: REPORTS,
            },
            {
                key: 'reportFilters', label: 'Report Filters', dict: true, helpText: 'Such as `start`, `end` and `unit`.',
            },
        ],
        sample: {
            id: 'requests-day',
            report: 'requests-day',
            properties: { unit: 'month', start: 1767225600000, end: 1769904000000 },
            series: [{ name: 'Requests', data: '[[1767225600000,10]]' }],
        },
        outputFields: [
            steps.idField,
            { key: 'report', label: 'Report' },
            { key: 'properties__unit', label: 'Unit' },
            { key: 'properties__start', label: 'Start', type: 'number' },
            { key: 'properties__end', label: 'End', type: 'number' },
            { key: 'series[]name', label: 'Series Name' },
            { key: 'series[]data', label: 'Series Data', type: 'string' },
        ],
    },
    async (api, { reportName, reportFilters = {} }) => {
        assertSafeNumber(reportName, 'Report');
        const params = Object.keys(reportFilters).length > 0 ? { filter: encodeFilter(reportFilters) } : {};
        const [chart] = rawItems(await api.send('get', `reporting/${reportName}`, params), 'Chart');
        if (!chart) return [];
        let properties = {};
        const series = [];
        for (const { name, property } of chart.list || []) {
            const values = looseProperties(property);
            if (name === 'Properties') properties = values;
            // Its points, as the JSON text NetLicensing sends.
            else series.push({ name: name || 'data', data: (property || []).find((entry) => entry.name === 'data')?.value });
        }
        return [{
            id: reportName, report: reportName, properties, series,
        }];
    },
);

module.exports = { triggers: [], searches: [findReport], creates: [] };
