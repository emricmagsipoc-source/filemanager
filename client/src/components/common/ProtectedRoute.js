import React, { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { AuthTransitionOverlay, Spinner, UserSplashScreen } from './LoadingOverlay';
import AdminPortal from '../../pages/AdminPortal';
import Login from '../../pages/Login';
import Register from '../../pages/Register';
import SharedView from '../../pages/SharedView';

export function ProtectedRoute({ children }) {
  const {
    isAuthenticated,
    isAdmin,
    isAdminSession,
    isAdminRoute,
    isAuthLoading,
    authTransition,
    authModalOpen,
    authModalView,
    setAuthModalView,
    closeAuthModal,
  } = useAuth();

  const [splashDone, setSplashDone] = useState(() => Boolean(isAdminRoute || isAdminSession));

  useEffect(() => {
    if (isAdminRoute || isAdminSession) {
      setSplashDone(true);
      return undefined;
    }
    const timer = setTimeout(() => setSplashDone(true), 4000);
    return () => clearTimeout(timer);
  }, [isAdminRoute, isAdminSession]);

  // Public share link route: /shared/<token>
  const sharedMatch =
    typeof window !== 'undefined'
      ? /^\/shared\/([^/]+)/.exec(window.location.pathname)
      : null;

  if (sharedMatch) {
    return <SharedView token={sharedMatch[1]} />;
  }

  // Dedicated Admin route (/adminfilemanager) stays strictly gated
  if (isAdminRoute) {
    if (isAuthLoading) {
      return (
        <div
          className="vd-auth-shell"
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}
        >
          <Spinner size="lg" />
          <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--accent-primary)' }}>
            Checking session…
          </span>
        </div>
      );
    }

    if (authTransition?.active) {
      return (
        <>
          <Login forceAdminPortal />
          <AuthTransitionOverlay label={authTransition.label} />
        </>
      );
    }

    if (isAuthenticated && isAdmin) {
      return <AdminPortal />;
    }
    return (
      <Login
        forceAdminPortal
        onSwitchToRegister={() => setAuthModalView('register')}
      />
    );
  }

  if (isAdminSession && !authTransition?.active) {
    return <AdminPortal />;
  }

  // User-side Splash Loading Screen on initial launch
  if (!splashDone || isAuthLoading) {
    return <UserSplashScreen label="Preparing your workspace…" />;
  }

  // User workspace shows all-skeleton content until authenticated; once logged in, Login modal never appears
  return (
    <>
      {children}
      {!isAuthenticated &&
        authModalOpen &&
        !authTransition?.active &&
        (authModalView === 'register' ? (
          <Register
            isModal
            onSwitchToLogin={() => setAuthModalView('login')}
            onClose={closeAuthModal}
          />
        ) : (
          <Login
            isModal
            onSwitchToRegister={() => setAuthModalView('register')}
            onClose={closeAuthModal}
          />
        ))}
    </>
  );
}

export default ProtectedRoute;
