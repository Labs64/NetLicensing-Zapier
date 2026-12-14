const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
    { ignores: ['build/', 'coverage/'] },
    js.configs.recommended,
    { languageOptions: { sourceType: 'commonjs', ecmaVersion: 'latest', globals: globals.node } },
];
