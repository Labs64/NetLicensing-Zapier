const paymentMethod = require('../lib/paymentMethod');
const steps = require('../lib/steps');

module.exports = {
    triggers: [steps.dropdown(paymentMethod)],
    searches: [steps.find(paymentMethod), steps.findMany(paymentMethod)],
    creates: [steps.update(paymentMethod)],
};
