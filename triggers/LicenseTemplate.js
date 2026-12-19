// Hidden: fills the License Template Number dropdown.
const licenseTemplate = require('../lib/licenseTemplate');
const { dropdown } = require('../lib/steps');

module.exports = dropdown(licenseTemplate);
