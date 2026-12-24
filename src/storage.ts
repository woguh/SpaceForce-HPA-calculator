import { fromLegacy, type Entry } from './engine/entry';

export const PROFILE_KEY = 'hpa.profile.v2';
/** Also read by the script in index.html that sets the theme before first paint. */
export const THEME_KEY = 'ussf_hpa_calculator_theme_v1';
const LEGACY_PROFILE_KEY = 'ussf_hpa_calculator_inputs_v1';

// Storage can be full, blocked or holding something unreadable. None of that should stop the calculator.
export function keep(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch { /* Not remembered this time. */ }
}

function read(key: string): any {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

export function loadProfile(): Partial<Entry> {
  const saved = read(PROFILE_KEY);
  if (saved) return saved;
  const old = read(LEGACY_PROFILE_KEY);
  return old ? fromLegacy(old) : {};
}
