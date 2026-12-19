const token = require('../lib/token');
const steps = require('../lib/steps');

const tokenType = {
    key: 'tokenType', label: 'Token Type', type: 'string', choices: {
        SHOP: 'Shop', APIKEY: 'API Key', ACTION: 'Action', DEFAULT: 'Default',
    },
};

module.exports = {
    triggers: [steps.dropdown(token)],
    searches: [steps.find(token), steps.findMany(token, { scope: [tokenType] })],
    creates: [steps.create(token), steps.remove(token)],
};
