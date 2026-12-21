const PATHS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  stack: '<rect x="4" y="15" width="16" height="5" rx="1.5"/><rect x="6" y="9.5" width="12" height="5" rx="1.5"/><rect x="8" y="4" width="8" height="5" rx="1.5"/>',
  flag: '<path d="M6 21V4M6 5h12l-2.5 4L18 13H6"/>',
  eye: '<g class="eye-open"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle class="eye-pupil" cx="12" cy="12" r="2.75"/></g><path class="eye-shut" d="M3 10c2.2 3.4 5.3 5.2 9 5.2s6.8-1.8 9-5.2M5.7 13.3l-1.8 2.5M9.5 14.9l-.8 2.9M14.5 14.9l.8 2.9M18.3 13.3l1.8 2.5"/>',
  male: '<circle cx="12" cy="5" r="2.5"/><path d="M7.5 10h9l-1.7 5.5H9.2ZM10 15.5V21M14 15.5V21"/>',
  female: '<circle cx="12" cy="5" r="2.5"/><path d="M10 10h4l3 7H7ZM10 17v4M14 17v4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  more: '<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>'
};

export function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${PATHS[name]}</svg>`;
}
