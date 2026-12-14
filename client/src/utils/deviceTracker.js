const DEVICE_ID_STORAGE_KEY = 'docucore_device_id';

export const DEVICE_ONLINE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes heartbeat window

export function getOrCreateDeviceId() {
  if (typeof window === 'undefined') return 'dev_server';
  try {
    let existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim()) return existing.trim();
    const generated = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'dev_browser_session';
  }
}

function detectOsAndType(ua) {
  const s = ua || '';
  if (/iphone/i.test(s)) return { os: 'iOS', deviceType: 'Phone', model: 'iPhone' };
  if (/ipad/i.test(s) || (/macintosh/i.test(s) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)) {
    return { os: 'iPadOS', deviceType: 'Tablet', model: 'iPad' };
  }
  if (/android/i.test(s)) {
    const isMobile = /mobile/i.test(s);
    const modelMatch = /Android [^;)]+;\s*([^)]+)\)/i.exec(s);
    const rawModel = modelMatch ? modelMatch[1].replace(/\s*Build\/.*/i, '').trim() : '';
    return {
      os: 'Android',
      deviceType: isMobile ? 'Phone' : 'Tablet',
      model: rawModel || (isMobile ? 'Android Phone' : 'Android Tablet'),
    };
  }
  if (/windows/i.test(s)) return { os: 'Windows', deviceType: 'Desktop', model: 'Windows PC' };
  if (/macintosh|mac os x/i.test(s)) return { os: 'macOS', deviceType: 'Desktop', model: 'Mac' };
  if (/linux/i.test(s)) return { os: 'Linux', deviceType: 'Desktop', model: 'Linux PC' };
  return { os: 'Unknown OS', deviceType: 'Desktop', model: 'Web Device' };
}

function detectBrowser(ua) {
  const s = ua || '';
  if (/edg\//i.test(s)) return 'Edge';
  if (/opr\//i.test(s) || /opera/i.test(s)) return 'Opera';
  if (/chrome|crios/i.test(s)) return 'Chrome';
  if (/firefox|fxios/i.test(s)) return 'Firefox';
  if (/safari/i.test(s)) return 'Safari';
  return 'Browser';
}

export function getCurrentDeviceInfo() {
  const deviceId = getOrCreateDeviceId();
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const { os, deviceType, model } = detectOsAndType(ua);
  const browser = detectBrowser(ua);
  const screenRes =
    typeof window !== 'undefined' && window.screen
      ? `${window.screen.width}×${window.screen.height}`
      : '';

  return {
    deviceId,
    deviceType,
    os,
    browser,
    deviceLabel: `${model} · ${browser}`,
    screen: screenRes,
    userAgent: ua.slice(0, 200),
  };
}

export function isDeviceSessionOnline(session, now = Date.now()) {
  if (!session || session.blocked || !session.isOnline) return false;
  const lastSeen = Number(session.lastSeenAt || session.updatedAt || 0);
  return now - lastSeen <= DEVICE_ONLINE_WINDOW_MS;
}
