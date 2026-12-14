const { it } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');

it('refers only to workflows that exist', () => {
    for (const file of ['README.md', 'CONTRIBUTING.md', '.github/workflows/zapier-release.yml']) {
        for (const [, name] of readFileSync(join(root, file), 'utf8').matchAll(/([\w-]+\.yml)/g)) {
            assert.ok(existsSync(join(root, '.github/workflows', name)), `${file} refers to ${name}`);
        }
    }
});
