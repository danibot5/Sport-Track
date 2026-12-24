import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const manifest = JSON.parse(readFileSync('src/public/manifest.webmanifest', 'utf8'));
const html = readFileSync('src/index.html', 'utf8');

describe('приложение за инсталиране (PWA)', () => {
  it('описанието на приложението има име, начален адрес и икони 192, 512 и maskable, които съществуват', () => {
    expect(manifest.name).toBe('SportTrack');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('./');
    expect(manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose}`)).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
    manifest.icons.forEach((icon) => expect(existsSync(`src/public/${icon.src}`)).toBe(true));
  });

  it('страницата сочи описанието и иконата за iPhone с относителни адреси, за да работи и в GitHub Pages', () => {
    expect(html).toContain('<link rel="manifest" href="manifest.webmanifest">');
    expect(html).toContain('<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">');
    expect(existsSync('src/public/icons/apple-touch-icon.png')).toBe(true);
    expect(existsSync('src/public/sw.js')).toBe(true);
  });
});
