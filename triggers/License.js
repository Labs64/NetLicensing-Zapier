// Hidden: fills the License Number dropdown.
const license = require('../lib/license');
const { dropdown } = require('../lib/steps');

module.exports = dropdown(license);
