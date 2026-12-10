#!/usr/bin/env node
// Tells, for each entry of "overrides" in package.json, whether it still changes what npm installs: the package that asks for the overridden dependency, the range it asks for, the version npm would pick without the override, and the commit that added the override.
// Usage: npm run check:overrides (exit 1 when an override is obsolete or redundant; it reads package-lock.json and the npm registry)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const json = file => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
const semver = createRequire(path.join(ROOT, 'package.json'))('semver');

const pkg = json('package.json');
const overrides = pkg.overrides ?? {};
// "$deepmerge" points to the root dependency of that name, as npm resolves it
const resolveSpec = spec => (spec.startsWith('$') ? (pkg.dependencies?.[spec.slice(1)] ?? pkg.devDependencies?.[spec.slice(1)] ?? spec) : spec);
const lock = json('package-lock.json').packages;

// "js-yaml@^3" -> { name: "js-yaml", range: "^3" }; "@scope/pkg" -> { name: "@scope/pkg", range: null }
function parseKey(key) {
    const at = key.lastIndexOf('@');
    return at > 0 ? { name: key.slice(0, at), range: key.slice(at + 1) } : { name: key, range: null };
}

const nameOf = lockPath => lockPath.slice(lockPath.lastIndexOf('node_modules/') + 'node_modules/'.length);
const installed = name => Object.entries(lock).filter(([p]) => p && nameOf(p) === name).map(([p, meta]) => ({ path: p, version: meta.version }));
const wanted = (meta, dep) => meta.dependencies?.[dep] ?? meta.optionalDependencies?.[dep] ?? meta.peerDependencies?.[dep] ?? null;

// Every installed package that declares the dependency, optionally only inside one parent (and parent version range)
function requesters(dep, parent) {
    return Object.entries(lock)
        .filter(([p, meta]) => p && wanted(meta, dep))
        .filter(([p, meta]) => !parent || (nameOf(p) === parent.name && (!parent.range || semver.satisfies(meta.version, parent.range))))
        .map(([p, meta]) => ({ path: p, name: nameOf(p), version: meta.version, range: wanted(meta, dep) }))
        // One line per name@version, even when npm installed several copies of it
        .filter((r, i, all) => all.findIndex(o => o.name === r.name && o.version === r.version && o.range === r.range) === i);
}

const published = new Map();
function versionsOf(name) {
    if (!published.has(name)) {
        // No shell: the package name is passed as one argument
        const run = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['view', name, 'versions', '--json'], { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32' });
        published.set(name, run.status === 0 ? [JSON.parse(run.stdout)].flat() : null);
    }
    return published.get(name);
}

// The first commit whose package.json holds this override at its own place (keys: the path from overrides down to it): git log -S only lists the commits that wrote the same "key": "spec" line, which another parent can hold too (css-select ^7.0.0 under svgo and under node-html-parser), so each one is checked by reading its package.json
function addedBy(keys, spec) {
    const line = `"${keys.at(-1)}": "${spec}"`;
    const log = spawnSync('git', ['log', '--reverse', '--format=%h %ad %s', '--date=short', `-S${line}`, '--', 'package.json'], { cwd: ROOT, encoding: 'utf8' });
    const candidates = (log.stdout ?? '').split('\n').filter(Boolean);
    const found = candidates.find(commit => {
        const show = spawnSync('git', ['show', `${commit.split(' ')[0]}:package.json`], { cwd: ROOT, encoding: 'utf8' });
        try {
            return keys.reduce((node, key) => node?.[key], JSON.parse(show.stdout).overrides) === spec;
        } catch {
            // A package.json that doesn't parse at that commit can't hold the override
            return false;
        }
    });
    return found ?? 'unknown commit';
}

// Flattens { "a": "1", "p": { "b": "2" } } into [{ key, dep, parent, spec }]
function entries(tree, parent = null, prefix = '', keys = []) {
    return Object.entries(tree).flatMap(([key, value]) => {
        if (typeof value === 'object') return entries(value, parseKey(key), `${prefix}${key} > `, [...keys, key]);
        // depRange: the versions the override applies to ("glob@>=10 <14"), null for every version
        const { name, range } = parseKey(key);
        return [{ label: `${prefix}${key}`, key, keys: [...keys, key], dep: name, depRange: range, parent, spec: value }];
    });
}

let problems = 0;
for (const entry of entries(overrides)) {
    const spec = resolveSpec(entry.spec);
    // An npm: alias or a local package (file:, link:) replaces the dependency instead of picking one of its versions
    const alias = /^(npm|file|link):/.test(spec);
    const asked = requesters(entry.dep, entry.parent);
    const origin = addedBy(entry.keys, entry.spec);
    console.log(`\n${entry.label}: ${entry.spec}`);
    console.log(`  added by ${origin}`);

    if (!asked.length) {
        // For a nested override, only the packages of its parent count
        let scope = '';
        if (entry.parent) scope = entry.parent.range ? ` ${entry.parent.name}@${entry.parent.range}` : ` ${entry.parent.name}`;
        console.log(`  ✖ obsolete: no installed package${scope} depends on ${entry.dep} any more`);
        problems++;
        continue;
    }
    if (alias) {
        const users = asked.map(r => `${r.name}@${r.version} (asks ${r.range})`).join(', ');
        console.log(`  ✔ active: replaces ${entry.dep} with ${spec.replace(/^npm:/, '')} for ${users}`);
        continue;
    }

    const versions = versionsOf(entry.dep);
    const needed = [];
    const older = [];
    let inRange = 0;
    for (const r of asked) {
        // The version npm would install for this package without the override
        const natural = versions ? semver.maxSatisfying(versions.filter(v => !semver.prerelease(v)), r.range) : null;
        // npm only overrides a version inside the range of the key: glob 7 is left alone by "glob@>=10 <14"
        if (entry.depRange && natural && !semver.satisfies(natural, entry.depRange)) {
            console.log(`  - ${r.name}@${r.version} asks ${entry.dep} ${r.range}: npm installs ${natural}, outside ${entry.depRange}, so the override doesn't apply`);
            continue;
        }
        inRange++;
        const ok = natural && semver.satisfies(natural, spec);
        const marker = ok ? '·' : '→';
        const matches = ok ? `, which already matches ${spec}` : '';
        console.log(`  ${marker} ${r.name}@${r.version} asks ${entry.dep} ${r.range}: without the override npm would install ${natural ?? '?'}${matches}`);
        if (!ok) needed.push(r);
        // The override holds the dependency below the version npm would pick: the reason it was added may be gone
        if (!ok && natural && semver.gt(natural, semver.maxSatisfying(versions, spec) ?? '0.0.0')) older.push(`${r.name} would get ${natural}`);
    }
    if (!versions) console.log(`  ? could not read the published versions of ${entry.dep}: check by hand`);
    else if (!inRange) {
        console.log(`  ✖ obsolete: no installed package would get a version of ${entry.dep} in ${entry.depRange} any more`);
        problems++;
    } else if (needed.length) console.log(`  ✔ active: still needed for ${[...new Set(needed.map(r => r.name))].join(', ')}`);
    else {
        console.log(`  ✖ redundant: every package that asks for ${entry.dep} would already get a version matching ${spec}`);
        problems++;
    }
    if (older.length) console.log(`  ⚠ holds ${entry.dep} below the version npm would pick (${older.join(', ')}): check that the reason in the commit above still applies`);
    const now = installed(entry.dep).map(i => i.version).filter(Boolean);
    if (now.length) console.log(`  installed: ${[...new Set(now)].join(', ')}`);
}

const summary = problems ? `${problems} override(s) to remove or review` : 'Every override still changes what npm installs';
console.log(`\n${summary}`);
process.exit(problems ? 1 : 0);
