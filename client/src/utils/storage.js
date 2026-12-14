import { DEFAULT_SETTINGS, STORAGE_KEYS } from './constants';

export function getStoredJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function setStoredJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeStoredKey(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors in restricted modes
  }
}

export function getMetadata() {
  const data = getStoredJSON(STORAGE_KEYS.ITEMS, []);
  return Array.isArray(data) ? data : [];
}

export function saveMetadata(items) {
  return setStoredJSON(STORAGE_KEYS.ITEMS, items);
}

export function getSettings() {
  const stored = getStoredJSON(STORAGE_KEYS.SETTINGS, null);
  return stored && typeof stored === 'object'
    ? { ...DEFAULT_SETTINGS, ...stored }
    : { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings) {
  return setStoredJSON(STORAGE_KEYS.SETTINGS, settings);
}

export function isInitialized() {
  return getStoredJSON(STORAGE_KEYS.INITIALIZED, false) === true;
}

export function markInitialized() {
  setStoredJSON(STORAGE_KEYS.INITIALIZED, true);
}

export function clearAppStorage() {
  removeStoredKey(STORAGE_KEYS.ITEMS);
  removeStoredKey(STORAGE_KEYS.SETTINGS);
  removeStoredKey(STORAGE_KEYS.INITIALIZED);
}
