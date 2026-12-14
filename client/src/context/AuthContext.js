import React, { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { ADMIN_ROUTE_PATH, isAdminRoutePath } from '../utils/constants';
import {
  checkDeviceBlocked,
  markDeviceSessionOffline,
  registerOrUpdateDeviceSession,
} from '../local/store';
import { confirmPasswordReset as confirmPasswordResetApi } from '../local/passwordReset';
import { getCurrentDeviceInfo, getOrCreateDeviceId } from '../utils/deviceTracker';
import { apiRequest, clearAccessToken, getAccessToken, saveAccessToken } from '../api/apiClient';

const DEVICE_BLOCKED_MESSAGE =
  'This phone/device has been blocked by the administrator and cannot sign in.';

const AuthContext = createContext(null);
const DEMO_SESSION_KEY = 'docucore_demo_session';
const PORTAL_MODE_KEY = 'docucore_portal_mode';

export const DEFAULT_ADMIN_EMAIL =
  process.env.REACT_APP_DEFAULT_ADMIN_EMAIL || 'admin@docucore.web';
// Never ship a live default admin password in production builds; only allow test/demo credentials in test runs.
export const DEFAULT_ADMIN_PASSWORD =
  process.env.NODE_ENV === 'test' ? 'emyric1111$' : '';

const MAX_AUTH_FAILURES = 5;
const AUTH_LOCKOUT_MS = 30 * 1000;

export const DEMO_USER = {
  uid: 'local-studio-user',
  docId: 'DOC-00001',
  name: 'Studio User',
  email: 'user@docucore.app',
  photoURL: '',
  role: 'user',
  isDemo: true,
};

export const DEMO_ADMIN = {
  uid: 'local-studio-admin',
  docId: 'DOC-00000',
  name: 'DocuCore Admin',
  email: DEFAULT_ADMIN_EMAIL,
  photoURL: '',
  role: 'admin',
  isDemo: true,
};

function getInitialPortalMode() {
  if (typeof window === 'undefined') return 'user';
  if (isAdminRoutePath(window.location.pathname)) return 'admin';
  return 'user';
}

export function AuthProvider({ children }) {
  const isTestEnv = process.env.NODE_ENV === 'test';
  const [currentPath, setCurrentPath] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [portalMode, setPortalMode] = useState(getInitialPortalMode);
  const portalModeRef = useRef(portalMode);
  portalModeRef.current = portalMode;

  const [user, setUser] = useState(() => {
    if (typeof window !== 'undefined') {
      if (getAccessToken()) return null;
      const savedDemo = window.localStorage.getItem(DEMO_SESSION_KEY);
      if (savedDemo === 'none') return null;
      if (savedDemo === 'admin') return DEMO_ADMIN;
      if (savedDemo === 'user') return DEMO_USER;
    }
    if (isTestEnv) {
      return isAdminRoutePath(typeof window !== 'undefined' ? window.location.pathname : '/')
        ? DEMO_ADMIN
        : DEMO_USER;
    }
    return null;
  });

  const [isAuthLoading, setIsAuthLoading] = useState(() => Boolean(getAccessToken()));
  const [authError, setAuthError] = useState('');
  const [authTransition, setAuthTransition] = useState({ active: false, label: '' });
  const userRef = useRef(user);
  userRef.current = user;
  const authFailuresRef = useRef({ count: 0, lockedUntil: 0 });
  const [authModalView, setAuthModalView] = useState('login');
  const [authModalOpen, setAuthModalOpen] = useState(() => {
    if (typeof window !== 'undefined' && isAdminRoutePath(window.location.pathname)) return false;
    if (isTestEnv) {
      return typeof window !== 'undefined' && window.localStorage.getItem(DEMO_SESSION_KEY) === 'none';
    }
    return !getAccessToken() && !(typeof window !== 'undefined' && window.localStorage.getItem(DEMO_SESSION_KEY));
  });

  const openAuthModal = useCallback((view = 'login') => {
    setAuthError('');
    setAuthModalView(view === 'register' ? 'register' : 'login');
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthError('');
    setAuthModalOpen(false);
  }, []);

  const runWithAuthTransition = useCallback(async (label, taskFn) => {
    const startedAt = Date.now();
    setAuthTransition({ active: true, label });
    try {
      const result = await taskFn();
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, 1400 - elapsed);
      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, remaining));
      }
      setAuthModalOpen(false);
      return result;
    } finally {
      setAuthTransition({ active: false, label: '' });
    }
  }, []);

  const updatePortalMode = useCallback((mode) => {
    const next = mode === 'admin' ? 'admin' : 'user';
    portalModeRef.current = next;
    setPortalMode(next);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(PORTAL_MODE_KEY, next);
    }
  }, []);

  const syncBrowserPath = useCallback((targetPath, { replace = false } = {}) => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname !== targetPath) {
      if (replace) window.history.replaceState({}, '', targetPath);
      else window.history.pushState({}, '', targetPath);
    }
    setCurrentPath(targetPath);
  }, []);

  const navigateToPortal = useCallback(
    (mode) => {
      const target = mode === 'admin' ? 'admin' : 'user';
      updatePortalMode(target);
      syncBrowserPath(target === 'admin' ? ADMIN_ROUTE_PATH : '/');
    },
    [syncBrowserPath, updatePortalMode]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const cleanPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    if (cleanPath === '/admin') {
      syncBrowserPath(ADMIN_ROUTE_PATH, { replace: true });
      updatePortalMode('admin');
    }
    const handlePopState = () => {
      const nextPath = window.location.pathname;
      setCurrentPath(nextPath);
      updatePortalMode(isAdminRoutePath(nextPath) ? 'admin' : 'user');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [syncBrowserPath, updatePortalMode]);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setIsAuthLoading(false);
      return undefined;
    }
    let active = true;
    apiRequest('/auth/me')
      .then(({ data }) => {
        if (active && data?.user) setUser(data.user);
      })
      .catch(() => {
        clearAccessToken();
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsAuthLoading(false);
      });
    return () => { active = false; };
  }, []);

  const activeUserUid = user?.uid;
  const activeUserRole = user?.role;
  const activeUserEmail = user?.email;
  const activeUserName = user?.name;
  useEffect(() => {
    if (!activeUserUid || activeUserRole === 'admin') return undefined;
    let active = true;
    const deviceInfo = getCurrentDeviceInfo();
    const deviceUser = {
      uid: activeUserUid,
      name: activeUserName || activeUserEmail || 'User',
      email: activeUserEmail || '',
    };
    const forceBlockedSignOut = async () => {
      if (!active) return;
      if (typeof window !== 'undefined') window.localStorage.removeItem(DEMO_SESSION_KEY);
      clearAccessToken();
      if (!active) return;
      setUser(null);
      setAuthError(DEVICE_BLOCKED_MESSAGE);
      setAuthModalView('login');
      setAuthModalOpen(true);
    };
    registerOrUpdateDeviceSession(deviceUser, deviceInfo, {
      isOnline: true,
      recordOpen: true,
    }).then((res) => {
      if (active && res?.blocked) forceBlockedSignOut();
    }).catch(() => {});
    const handleStorageChange = (event) => {
      if (event.key === 'docucore_device_sessions') {
        checkDeviceBlocked(deviceInfo.deviceId).then((status) => {
          if (active && status.blocked) forceBlockedSignOut();
        });
      }
    };
    const handlePageHide = () => {
      markDeviceSessionOffline(deviceInfo.deviceId, deviceUser);
    };
    const handleVisibilityChange = () => {
      if (typeof document === 'undefined') return;
      if (document.visibilityState === 'visible') {
        registerOrUpdateDeviceSession(deviceUser, deviceInfo, {
          isOnline: true,
          recordOpen: true,
        }).then((res) => {
          if (active && res?.blocked) forceBlockedSignOut();
        }).catch(() => {});
      } else if (document.visibilityState === 'hidden') {
        markDeviceSessionOffline(deviceInfo.deviceId, deviceUser);
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorageChange);
      window.addEventListener('pagehide', handlePageHide);
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    const heartbeatTimer = setInterval(() => {
      registerOrUpdateDeviceSession(deviceUser, deviceInfo, { isOnline: true }).then((res) => {
        if (active && res?.blocked) forceBlockedSignOut();
      }).catch(() => {});
    }, 30000);
    return () => {
      active = false;
      clearInterval(heartbeatTimer);
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorageChange);
        window.removeEventListener('pagehide', handlePageHide);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [activeUserUid, activeUserRole, activeUserEmail, activeUserName]);

  const login = useCallback(
    async (email, password) => {
      setAuthError('');
      updatePortalMode('user');
      if (typeof window !== 'undefined' && isAdminRoutePath(window.location.pathname)) {
        syncBrowserPath('/');
      }
      const normalizedEmail = String(email || '').trim().toLowerCase();
      const now = Date.now();
      if (authFailuresRef.current.lockedUntil > now) {
        const waitSec = Math.ceil((authFailuresRef.current.lockedUntil - now) / 1000);
        const lockMsg = `Too many failed attempts. Please wait ${waitSec}s before trying again.`;
        setAuthError(lockMsg);
        throw new Error(lockMsg);
      }

      const deviceId = getOrCreateDeviceId();
      const preCheck = await checkDeviceBlocked(deviceId);
      if (preCheck.blocked) {
        setAuthError(DEVICE_BLOCKED_MESSAGE);
        throw new Error(DEVICE_BLOCKED_MESSAGE);
      }

      return runWithAuthTransition('Signing in to DocuCore…', async () => {
        const { data } = await apiRequest('/auth/login', {
          method: 'POST',
          authRequired: false,
          body: { email: normalizedEmail, password, deviceId },
        });
        saveAccessToken(data.token);
        authFailuresRef.current = { count: 0, lockedUntil: 0 };
        if (typeof window !== 'undefined') window.localStorage.removeItem(DEMO_SESSION_KEY);
        setUser(data.user);
        if (data.user?.role === 'admin') updatePortalMode('admin');
        return data.user;
      }).catch((error) => {
        setAuthError(error?.message || 'Sign in failed.');
        throw error;
      });
    },
    [runWithAuthTransition, syncBrowserPath, updatePortalMode]
  );

  const confirmPasswordReset = useCallback(async ({ identifier, newPassword } = {}) => {
    setAuthError('');
    try {
      const demoSession = typeof window !== 'undefined'
        ? window.localStorage.getItem(DEMO_SESSION_KEY)
        : null;
      if (demoSession !== 'user' && demoSession !== 'admin') {
        throw new Error('Password reset for MongoDB accounts needs email delivery configured. Contact your administrator.');
      }
      return await confirmPasswordResetApi({ identifier, newPassword });
    } catch (err) {
      setAuthError(err?.message || 'Failed to reset the password.');
      throw err;
    }
  }, []);

  const register = useCallback(
    async (name, email, password) => {
      setAuthError('');
      updatePortalMode('user');
      if (typeof window !== 'undefined' && isAdminRoutePath(window.location.pathname)) {
        syncBrowserPath('/');
      }
      const trimmedName = String(name || '').trim();
      const normalizedEmail = String(email || '').trim().toLowerCase();

      if (trimmedName.length < 2) {
        const message = 'Enter your full name (at least 2 characters).';
        setAuthError(message);
        throw new Error(message);
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        const message = 'Please enter a valid email address.';
        setAuthError(message);
        throw new Error(message);
      }
      if (String(password || '').length < 6) {
        const message = 'Password must be at least 6 characters.';
        setAuthError(message);
        throw new Error(message);
      }

      const deviceId = getOrCreateDeviceId();
      const preCheck = await checkDeviceBlocked(deviceId);
      if (preCheck.blocked) {
        setAuthError(DEVICE_BLOCKED_MESSAGE);
        throw new Error(DEVICE_BLOCKED_MESSAGE);
      }

      return runWithAuthTransition('Creating DocuCore account…', async () => {
        const { data } = await apiRequest('/auth/register', {
          method: 'POST',
          authRequired: false,
          body: { name: trimmedName, email: normalizedEmail, password, deviceId },
        });
        saveAccessToken(data.token);
        if (typeof window !== 'undefined') window.localStorage.removeItem(DEMO_SESSION_KEY);
        setUser(data.user);
        return data.user;
      }).catch((error) => {
        setAuthError(error?.message || 'Account creation failed.');
        throw error;
      });
    },
    [runWithAuthTransition, syncBrowserPath, updatePortalMode]
  );

  const loginAdmin = useCallback(
    async (email, password) => {
      setAuthError('');
      updatePortalMode('admin');
      syncBrowserPath(ADMIN_ROUTE_PATH);
      const normalizedEmail = String(email || '').trim().toLowerCase();
      const now = Date.now();
      if (authFailuresRef.current.lockedUntil > now) {
        const waitSec = Math.ceil((authFailuresRef.current.lockedUntil - now) / 1000);
        const lockMsg = `Too many failed admin attempts. Please wait ${waitSec}s before trying again.`;
        setAuthError(lockMsg);
        throw new Error(lockMsg);
      }

      return runWithAuthTransition('Verifying Admin access…', async () => {
        const { data } = await apiRequest('/auth/login', {
          method: 'POST',
          authRequired: false,
          body: { email: normalizedEmail, password },
        });
        if (data.user?.role !== 'admin') throw new Error('This account does not have Admin access.');
        saveAccessToken(data.token);
        if (typeof window !== 'undefined') window.localStorage.removeItem(DEMO_SESSION_KEY);
        authFailuresRef.current = { count: 0, lockedUntil: 0 };
        setUser(data.user);
        return data.user;
      }).catch((error) => {
        setAuthError(error?.message || 'Admin sign in failed.');
        throw error;
      });
    },
    [runWithAuthTransition, syncBrowserPath, updatePortalMode]
  );

  const enterDemoMode = useCallback(
    async (mode = 'user') => {
      setAuthError('');
      const target = mode === 'admin' ? 'admin' : 'user';
      if (target === 'user') {
        const status = await checkDeviceBlocked(getOrCreateDeviceId());
        if (status.blocked) {
          setAuthError(DEVICE_BLOCKED_MESSAGE);
          throw new Error(DEVICE_BLOCKED_MESSAGE);
        }
      }
      updatePortalMode(target);
      syncBrowserPath(target === 'admin' ? ADMIN_ROUTE_PATH : '/');
      return runWithAuthTransition(
        target === 'admin' ? 'Entering Admin Portal…' : 'Opening Local Workspace…',
        async () => {
          if (typeof window !== 'undefined') window.localStorage.setItem(DEMO_SESSION_KEY, target);
          setUser(target === 'admin' ? DEMO_ADMIN : DEMO_USER);
        }
      );
    },
    [runWithAuthTransition, syncBrowserPath, updatePortalMode]
  );

  const logout = useCallback(async () => {
    setAuthError('');
    const onAdminPath = typeof window !== 'undefined' && isAdminRoutePath(window.location.pathname);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
      if (onAdminPath) updatePortalMode('admin');
      else updatePortalMode('user');
    }
    const currentUser = userRef.current;
    if (currentUser && currentUser.role !== 'admin') {
      await markDeviceSessionOffline(getOrCreateDeviceId(), currentUser);
    }
    clearAccessToken();
    setUser(null);
    if (!onAdminPath) {
      setAuthModalView('login');
      setAuthModalOpen(true);
    }
  }, [updatePortalMode]);

  const isAdminRoute = isAdminRoutePath(currentPath);
  const isAdmin = Boolean(user && user.role === 'admin');
  const isAdminSession = Boolean(user && isAdmin && (portalMode === 'admin' || isAdminRoute));

  const value = {
    user,
    portalMode,
    currentPath,
    isAdminRoute,
    adminRoutePath: ADMIN_ROUTE_PATH,
    isAuthenticated: Boolean(user),
    isAdmin,
    isAdminSession,
    isAuthLoading,
    authError,
    setAuthError,
    authTransition,
    authModalOpen,
    authModalView,
    setAuthModalView,
    openAuthModal,
    closeAuthModal,
    navigateToPortal,
    login,
    loginAdmin,
    register,
    confirmPasswordReset,
    enterDemoMode,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthContext;
