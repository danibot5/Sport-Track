import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('икони', () => {
  it('в кода на сайта няма емоджита и символи вместо икони', () => {
    const files = readdirSync('src', { recursive: true }).filter((file) => /\.(js|css|html|svg)$/.test(file));
    const found = files.flatMap((file) => [...readFileSync(`src/${file}`, 'utf8').matchAll(/\p{Extended_Pictographic}|[\uFE0F\u20E3\u2190\u25A0-\u27BF\u2B00-\u2BFF]|[\u{1F1E6}-\u{1F1FF}]/gu)].map(([symbol]) => `${file}: ${symbol}`));
    expect(files.length).toBeGreaterThan(20);
    expect(found).toEqual([]);
  });
});
