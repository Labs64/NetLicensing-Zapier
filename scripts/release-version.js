// Prints the version to release, or says why there is none.
// Usage: node scripts/release-version.js <current> <patch|minor|x.y.z> [tags]
const [current, wanted, ...tags] = process.argv.slice(2);

const parse = (version) => version.split('.').map(Number);
const [major, minor, patch] = parse(current);
const bumps = { patch: [major, minor, patch + 1], minor: [major, minor + 1, 0] };
const fail = (message) => {
    console.error(message);
    process.exit(1);
};

// `wanted` is typed by a person: a name such as "constructor" is not a bump.
const next = Object.hasOwn(bumps, wanted) ? bumps[wanted].join('.') : wanted;
if (!/^\d+\.\d+\.\d+$/.test(next)) fail(`Enter patch, minor or a version, not "${wanted}".`);
// Zapier moves users only within one major version, so a new one is never a bump: it has to be typed.
const newMajor = `${major + 1}.0.0`;
if (parse(next)[0] > major && next !== newMajor) fail(`${next} cannot be released: the next major is ${newMajor}.`);
if (tags.includes(next)) fail(`${next} is already released.`);
if (next.localeCompare(current, 'en', { numeric: true }) < 0) fail(`${next} is older than ${current}.`);
console.log(next);
