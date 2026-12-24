import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync('desktop/package.json', 'utf8'));
const main = readFileSync('desktop/main.js', 'utf8');

describe('програма за Windows (.exe)', () => {
  it('сглобява инсталатор и преносимо .exe от файлове, които съществуват', () => {
    expect(pkg.build.appId).toBe('app.sporttrack.desktop');
    expect(pkg.build.win.target).toEqual(['nsis', 'portable']);
    [...pkg.build.files, pkg.build.win.icon].forEach((file) => expect(existsSync(`desktop/${file}`)).toBe(true));
  });

  it('отваря публикувания сайт, без достъп до компютъра, а чуждите връзки – в браузъра', () => {
    expect(main).toContain("const APP_URL = 'https://sport-track-six.vercel.app/';");
    expect(main).toContain('contextIsolation: true, sandbox: true, nodeIntegration: false');
    expect(main).toContain("return { action: 'deny' };");
    expect(main).toContain('shell.openExternal(url)');
  });
});
