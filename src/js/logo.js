let count = 0;

export function logo(size = 36) {
  count += 1;
  const id = `st-logo-${count}`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f6bed"/><stop offset="1" stop-color="#1497d4"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="url(#${id})"/><path d="M12 40h8l6-16 8 24 6-14h12" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
