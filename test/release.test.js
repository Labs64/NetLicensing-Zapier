const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const release = (current, wanted, ...tags) => spawnSync(
    process.execPath,
    [join(root, 'scripts/release-version.js'), current, wanted, ...tags],
    { encoding: 'utf8' },
);

describe('the version of a release', () => {
    const cases = [['patch', '0.10.2'], ['minor', '0.11.0'], ['0.10.1', '0.10.1'], ['0.12.0', '0.12.0'], ['1.0.0', '1.0.0']];
    for (const [wanted, version] of cases) {
        it(`${wanted} from 0.10.1 is ${version}`, () => {
            const result = release('0.10.1', wanted, '0.10.0');
            assert.equal(result.stdout.trim(), version, result.stderr);
            assert.equal(result.status, 0);
        });
    }

    const refused = [
        ['a number that was released', '0.10.0', '0.10.0', /already released/],
        ['a bump that lands on a released number', 'patch', '0.10.2', /already released/],
        ['a major that skips one', '2.0.0', '', /next major is 1\.0\.0/],
        ['a new major that does not start at .0.0', '1.0.1', '', /next major is 1\.0\.0/],
        ['an older number', '0.9.9', '', /older than 0\.10\.1/],
        ['anything else', 'major', '', /patch, minor or a version/],
        ['a name every object has', 'constructor', '', /patch, minor or a version/],
        ['another name every object has', 'toString', '', /patch, minor or a version/],
    ];
    for (const [what, wanted, tag, message] of refused) {
        it(`refuses ${what}`, () => {
            const result = release('0.10.1', wanted, ...(tag ? [tag] : []));
            assert.equal(result.status, 1);
            assert.equal(result.stdout, '');
            assert.match(result.stderr, message);
        });
    }
});

describe('the version after a new major', () => {
    for (const [wanted, version] of [['patch', '1.0.1'], ['minor', '1.1.0'], ['2.0.0', '2.0.0']]) {
        it(`${wanted} from 1.0.0 is ${version}`, () => {
            assert.equal(release('1.0.0', wanted).stdout.trim(), version);
        });
    }
});

describe('the release workflow', () => {
    const workflow = read('.github/workflows/zapier-release.yml');

    const upload = 'zapier-platform" push';

    it('installs the CLI before the deploy key is there, and runs no install scripts', () => {
        const [before, after] = workflow.split('ZAPIER_DEPLOY_KEY: $');
        assert.match(before, /npm install --prefix "\$RUNNER_TEMP\/zapier-cli" --ignore-scripts/);
        assert.match(before, /--before=/);
        assert.doesNotMatch(workflow, /npm run zapier:push|npx /);
        assert.match(workflow, /npm_config_ignore_scripts: 'true'/);
        assert.equal(workflow.split('ZAPIER_DEPLOY_KEY }}').length, 2, 'the key is set for one step');
        assert.ok(after);
    });

    it('decides the version before it uploads', () => {
        const at = (text) => workflow.indexOf(text);
        assert.ok(at('scripts/release-version.js') > 0);
        assert.ok(at('scripts/release-version.js') < at(upload));
    });

    it('commits and tags only after the upload', () => {
        assert.ok(workflow.indexOf('git push --atomic') > workflow.indexOf(upload));
    });

    it('never puts an input into a script', () => {
        for (const line of workflow.split('\n')) {
            if (line.includes('inputs.')) assert.match(line, /^\s+[A-Z_]+: \$\{\{ inputs\.\w+ \}\}$/);
        }
    });

    it('has release steps without a version number to keep up to date', () => {
        const steps = read('CONTRIBUTING.md').split('\n## Release')[1].split('\n### Listing')[0];
        const commands = steps.match(/```sh\n[\s\S]*?```/g).join('\n');
        assert.doesNotMatch(commands.replace(/zapier-platform-cli@[\d.]+/g, ''), /\d+\.\d+\.\d+/);
    });
});
