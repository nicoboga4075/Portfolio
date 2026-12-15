/** @jest-environment node */
const { spawnSync } = require('node:child_process');
const { scripts } = require('../../package.json');

// Runs the preinstall script, and npm-only through it, in a shell, as a package manager does, with the user agent it sets
const preinstall = (userAgent) => spawnSync(scripts.preinstall, { shell: true, encoding: 'utf8', env: { ...process.env, npm_config_user_agent: userAgent } });

describe('preinstall of package.json', () => {
    test('lets npm install', () => {
        const { status, stderr } = preinstall('npm/10.9.4 node/v22.23.4 linux x64 workspaces/false');
        expect(stderr).toBe('');
        expect(status).toBe(0);
    });

    // yarn and pnpm also name npm in their user agent
    test.each(['yarn/1.22.22 npm/? node/v22.23.4 win32 x64', 'pnpm/10.34.10 npm/? node/v22.23.4 win32 x64', 'bun/1.3.0 npm/? node/v24.3.0 linux x64'])('refuses %s', (userAgent) => {
        const { status, stderr } = preinstall(userAgent);
        expect(status).toBe(1);
        expect(stderr).toContain('Install with npm ci');
    });
});
