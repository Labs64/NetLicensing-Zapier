const utility = require('../lib/utility');
const steps = require('../lib/steps');

module.exports = {
    triggers: [],
    searches: Object.values(utility).map((list) => steps.findAll(list)),
    creates: [],
};
