import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';

function registerServiceWorker() {
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;

  const register = () => {
    navigator.serviceWorker
      .register(`${process.env.PUBLIC_URL}/service-worker.js`)
      .catch(() => {});
  };

  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

function disableBrowserZoom() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const preventGesture = (event) => {
    event.preventDefault();
  };

  const preventWheelZoom = (event) => {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
    }
  };

  const preventKeyZoom = (event) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      (event.key === '+' ||
        event.key === '-' ||
        event.key === '=' ||
        event.key === '_' ||
        event.key === '0' ||
        event.code === 'NumpadAdd' ||
        event.code === 'NumpadSubtract')
    ) {
      event.preventDefault();
    }
  };

  document.addEventListener('gesturestart', preventGesture, { passive: false });
  document.addEventListener('gesturechange', preventGesture, { passive: false });
  document.addEventListener('gestureend', preventGesture, { passive: false });
  window.addEventListener('wheel', preventWheelZoom, { passive: false });
  window.addEventListener('keydown', preventKeyZoom);
}

disableBrowserZoom();

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

registerServiceWorker();
reportWebVitals();
