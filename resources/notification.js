const notification = require('../lib/notification');
const steps = require('../lib/steps');

module.exports = {
    triggers: [steps.dropdown(notification)],
    searches: [steps.find(notification), steps.findMany(notification)],
    creates: [steps.create(notification), steps.update(notification), steps.remove(notification)],
};
