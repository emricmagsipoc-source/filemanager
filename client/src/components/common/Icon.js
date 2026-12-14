import React from 'react';

export function Icon({
  name,
  size = 18,
  className = '',
  filled = false,
  strokeWidth = 1.75,
  'aria-hidden': ariaHidden = true,
  ...props
}) {
  const commonProps = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className: `vd-icon ${className}`.trim(),
    'aria-hidden': ariaHidden,
    ...props,
  };

  switch (name) {
    case 'folder':
      return (
        <svg {...commonProps}>
          <path
            d="M3 6.75A2.25 2.25 0 0 1 5.25 4.5h4.17c.6 0 1.17.24 1.59.66l1.33 1.34c.42.42.99.66 1.59.66h4.82A2.25 2.25 0 0 1 21 9.4v7.85A2.25 2.25 0 0 1 18.75 19.5H5.25A2.25 2.25 0 0 1 3 17.25V6.75Z"
            fill={filled ? 'currentColor' : 'none'}
            fillOpacity={filled ? 0.16 : 0}
          />
        </svg>
      );
    case 'file':
      return (
        <svg {...commonProps}>
          <path d="M14 2.5H6.75A2.25 2.25 0 0 0 4.5 4.75v14.5a2.25 2.25 0 0 0 2.25 2.25h10.5a2.25 2.25 0 0 0 2.25-2.25V8L14 2.5Z" />
          <path d="M14 2.5V8h5.5" />
        </svg>
      );
    case 'image':
      return (
        <svg {...commonProps}>
          <rect x="3.5" y="4.5" width="17" height="15" rx="2.25" />
          <circle cx="8.75" cy="9.25" r="1.5" />
          <path d="m20.5 15.5-4.35-4.35a1.5 1.5 0 0 0-2.12 0L7.5 17.7" />
        </svg>
      );
    case 'video':
      return (
        <svg {...commonProps}>
          <rect x="2.75" y="5.5" width="13.5" height="13" rx="2" />
          <path d="m16.25 10 5-2.75v9.5l-5-2.75V10Z" />
        </svg>
      );
    case 'audio':
      return (
        <svg {...commonProps}>
          <path d="M9 17.5V6.25l10-2v11.25" />
          <circle cx="6.5" cy="17.5" r="2.5" />
          <circle cx="16.5" cy="15.5" r="2.5" />
        </svg>
      );
    case 'pdf':
      return (
        <svg {...commonProps}>
          <path d="M14 2.5H6.75A2.25 2.25 0 0 0 4.5 4.75v14.5a2.25 2.25 0 0 0 2.25 2.25h10.5a2.25 2.25 0 0 0 2.25-2.25V8L14 2.5Z" />
          <path d="M14 2.5V8h5.5" />
          <path d="M8.5 13h7" />
          <path d="M8.5 16.5h4.5" />
        </svg>
      );
    case 'code':
      return (
        <svg {...commonProps}>
          <path d="m8.5 8-4.5 4 4.5 4" />
          <path d="m15.5 8 4.5 4-4.5 4" />
          <path d="m13.5 5.5-3 13" />
        </svg>
      );
    case 'archive':
      return (
        <svg {...commonProps}>
          <rect x="3.5" y="4" width="17" height="4.5" rx="1.25" />
          <path d="M5 8.5v10a1.75 1.75 0 0 0 1.75 1.75h10.5A1.75 1.75 0 0 0 19 18.5v-10" />
          <path d="M10 13h4" />
        </svg>
      );
    case 'star':
      return (
        <svg {...commonProps}>
          <path
            d="m12 3.25 2.65 5.38 5.93.86-4.29 4.18 1.01 5.91L12 16.79l-5.3 2.79 1.01-5.91-4.29-4.18 5.93-.86L12 3.25Z"
            fill={filled ? 'currentColor' : 'none'}
          />
        </svg>
      );
    case 'trash':
      return (
        <svg {...commonProps}>
          <path d="M4 6.5h16" />
          <path d="M9.5 3.75h5a1 1 0 0 1 1 1V6.5h-7V4.75a1 1 0 0 1 1-1Z" />
          <path d="M6.5 6.5v12.25A1.75 1.75 0 0 0 8.25 20.5h7.5a1.75 1.75 0 0 0 1.75-1.75V6.5" />
          <path d="M10 10.5v5.5" />
          <path d="M14 10.5v5.5" />
        </svg>
      );
    case 'upload':
      return (
        <svg {...commonProps}>
          <path d="M12 15.5V4.5" />
          <path d="m7.5 9 4.5-4.5L16.5 9" />
          <path d="M4 15.5v2.75A1.75 1.75 0 0 0 5.75 20h12.5A1.75 1.75 0 0 0 20 18.25V15.5" />
        </svg>
      );
    case 'search':
      return (
        <svg {...commonProps}>
          <circle cx="11" cy="11" r="6.75" />
          <path d="m20 20-4.2-4.2" />
        </svg>
      );
    case 'sun':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.75v2" />
          <path d="M12 19.25v2" />
          <path d="m5.46 5.46 1.42 1.42" />
          <path d="m17.12 17.12 1.42 1.42" />
          <path d="M2.75 12h2" />
          <path d="M19.25 12h2" />
          <path d="m5.46 18.54 1.42-1.42" />
          <path d="m17.12 6.88 1.42-1.42" />
        </svg>
      );
    case 'moon':
      return (
        <svg {...commonProps}>
          <path d="M20.25 14.2A8.25 8.25 0 0 1 9.8 3.75a8.25 8.25 0 1 0 10.45 10.45Z" />
        </svg>
      );
    case 'grid':
      return (
        <svg {...commonProps}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'list':
      return (
        <svg {...commonProps}>
          <path d="M8.5 6.5h12" />
          <path d="M8.5 12h12" />
          <path d="M8.5 17.5h12" />
          <circle cx="4.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="4.5" cy="17.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...commonProps}>
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </svg>
      );
    case 'edit':
      return (
        <svg {...commonProps}>
          <path d="M15.75 4.25a2.12 2.12 0 1 1 3 3L8.25 17.75 4 19l1.25-4.25L15.75 4.25Z" />
        </svg>
      );
    case 'move':
      return (
        <svg {...commonProps}>
          <path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h4l1.5 1.75h7.5a2 2 0 0 1 2 2v7.75a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7.5Z" />
          <path d="m11 13.5 2.5-2.5L11 8.5" />
          <path d="M7.5 11h6" />
        </svg>
      );
    case 'download':
      return (
        <svg {...commonProps}>
          <path d="M12 4.5v10.75" />
          <path d="m7.75 11 4.25 4.25L16.25 11" />
          <path d="M4 16.5v2A1.75 1.75 0 0 0 5.75 20.25h12.5A1.75 1.75 0 0 0 20 18.5v-2" />
        </svg>
      );
    case 'eye':
      return (
        <svg {...commonProps}>
          <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5-9.5-6.5-9.5-6.5Z" />
          <circle cx="12" cy="12" r="2.75" />
        </svg>
      );
    case 'eye-off':
      return (
        <svg {...commonProps}>
          <path d="M17.94 17.94A10.1 10.1 0 0 1 12 18.5c-6 0-9.5-6.5-9.5-6.5a17.7 17.7 0 0 1 4.18-4.88" />
          <path d="M9.9 5.75A9.4 9.4 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17.7 17.7 0 0 1-2.25 3.1" />
          <path d="M14.12 14.12a3 3 0 0 1-4.24-4.24" />
          <path d="m3 3 18 18" />
        </svg>
      );
    case 'restore':
      return (
        <svg {...commonProps}>
          <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" />
          <path d="M3.5 4.5v4h4" />
        </svg>
      );
    case 'x':
      return (
        <svg {...commonProps}>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      );
    case 'check':
      return (
        <svg {...commonProps}>
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      );
    case 'menu':
      return (
        <svg {...commonProps}>
          <path d="M4 6.5h16" />
          <path d="M4 12h16" />
          <path d="M4 17.5h16" />
        </svg>
      );
    case 'home':
      return (
        <svg {...commonProps}>
          <path d="m3.5 10.5 8.5-7 8.5 7V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19v-8.5Z" />
          <path d="M9.5 20.5v-6h5v6" />
        </svg>
      );
    case 'chevron-right':
      return (
        <svg {...commonProps}>
          <path d="m9 6 6 6-6 6" />
        </svg>
      );
    case 'arrow-up':
      return (
        <svg {...commonProps}>
          <path d="M12 18V6" />
          <path d="m6.5 11.5 5.5-5.5 5.5 5.5" />
        </svg>
      );
    case 'arrow-down':
      return (
        <svg {...commonProps}>
          <path d="M12 6v12" />
          <path d="m6.5 12.5 5.5 5.5 5.5-5.5" />
        </svg>
      );
    case 'dashboard':
      return (
        <svg {...commonProps}>
          <rect x="3.5" y="3.5" width="7.25" height="9.25" rx="1.5" />
          <rect x="13.25" y="3.5" width="7.25" height="5.5" rx="1.5" />
          <rect x="13.25" y="11.25" width="7.25" height="9.25" rx="1.5" />
          <rect x="3.5" y="15" width="7.25" height="5.5" rx="1.5" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
    case 'alert':
      return (
        <svg {...commonProps}>
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
          <path d="M12 9v4" />
          <circle cx="12" cy="17" r="0.75" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'info':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11.5v5" />
          <circle cx="12" cy="8" r="0.75" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'hard-drive':
      return (
        <svg {...commonProps}>
          <path d="M21 15H3l2.6-8.2A2 2 0 0 1 7.5 5.5h9a2 2 0 0 1 1.9 1.3L21 15Z" />
          <path d="M3 15v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3" />
          <circle cx="7.5" cy="17.5" r="0.75" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'help-circle':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9.25" />
          <path d="M9.35 9.25a2.75 2.75 0 0 1 5.3.92c0 1.83-2.65 2.33-2.65 3.83" />
          <circle cx="12" cy="17.25" r="0.85" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'sparkles':
      return (
        <svg {...commonProps}>
          <path d="m12 3 1.85 4.65L18.5 9.5l-4.65 1.85L12 16l-1.85-4.65L5.5 9.5l4.65-1.85L12 3Z" />
          <path d="m19 15 .85 2.15L22 18l-2.15.85L19 21l-.85-2.15L16 18l2.15-.85L19 15Z" />
        </svg>
      );
    case 'keyboard':
      return (
        <svg {...commonProps}>
          <rect x="2.75" y="5.5" width="18.5" height="13" rx="2.25" />
          <path d="M6.5 9.5h.01M10 9.5h.01M13.5 9.5h.01M17 9.5h.01M7.5 14.5h9" />
        </svg>
      );
    case 'file-text':
      return (
        <svg {...commonProps}>
          <path d="M14 2.5H6.75A2.25 2.25 0 0 0 4.5 4.75v14.5a2.25 2.25 0 0 0 2.25 2.25h10.5a2.25 2.25 0 0 0 2.25-2.25V8L14 2.5Z" />
          <path d="M14 2.5V8h5.5" />
          <path d="M8.5 12.5h7M8.5 16h5" />
        </svg>
      );
    case 'save':
      return (
        <svg {...commonProps}>
          <path d="M17.5 20.5H6.5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h8.75L19.5 7.75V18.5a2 2 0 0 1-2 2Z" />
          <path d="M15.5 20.5v-6.5h-7v6.5" />
          <path d="M8.5 3.5v4h6" />
        </svg>
      );
    case 'printer':
      return (
        <svg {...commonProps}>
          <path d="M7 9V4.5h10V9" />
          <rect x="4" y="9" width="16" height="8" rx="2" />
          <path d="M7 14.5h10v5H7z" />
        </svg>
      );
    case 'undo':
      return (
        <svg {...commonProps}>
          <path d="M9 7H4v5" />
          <path d="M4.5 11.5A7.5 7.5 0 1 1 7 18" />
        </svg>
      );
    case 'redo':
      return (
        <svg {...commonProps}>
          <path d="M15 7h5v5" />
          <path d="M19.5 11.5A7.5 7.5 0 1 0 17 18" />
        </svg>
      );
    case 'align-left':
      return (
        <svg {...commonProps}>
          <path d="M4 6h16M4 10h10M4 14h14M4 18h8" />
        </svg>
      );
    case 'align-center':
      return (
        <svg {...commonProps}>
          <path d="M4 6h16M7 10h10M5 14h14M8 18h8" />
        </svg>
      );
    case 'align-right':
      return (
        <svg {...commonProps}>
          <path d="M4 6h16M10 10h10M6 14h14M12 18h8" />
        </svg>
      );
    case 'list-bullet':
      return (
        <svg {...commonProps}>
          <path d="M9 6.5h11M9 12h11M9 17.5h11" />
          <circle cx="4.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="4.5" cy="17.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'list-ordered':
      return (
        <svg {...commonProps}>
          <path d="M10 6.5h10M10 12h10M10 17.5h10" />
          <path d="M4 5.5h1.5v3M4 11h2l-2 2.5h2M4 16.5h2v3H4" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...commonProps}>
          <path d="M12 3 4.5 6.25v5.5c0 4.65 3.2 8.75 7.5 9.75 4.3-1 7.5-5.1 7.5-9.75v-5.5L12 3Z" />
          <path d="m9.25 12.25 2 2 3.75-4" />
        </svg>
      );
    case 'user':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
        </svg>
      );
    case 'log-out':
      return (
        <svg {...commonProps}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="m16 17 5-5-5-5" />
          <path d="M21 12H9" />
        </svg>
      );
    case 'log-in':
      return (
        <svg {...commonProps}>
          <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
          <path d="m10 17 5-5-5-5" />
          <path d="M15 12H3" />
        </svg>
      );
    case 'chevron-down':
      return (
        <svg {...commonProps}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      );
    case 'smartphone':
      return (
        <svg {...commonProps}>
          <rect x="6.5" y="2.75" width="11" height="18.5" rx="2.25" />
          <path d="M10.5 18h3" />
        </svg>
      );
    case 'monitor':
      return (
        <svg {...commonProps}>
          <rect x="3" y="4" width="18" height="12.5" rx="2" />
          <path d="M8.5 20h7M12 16.5V20" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...commonProps}>
          <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
          <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
        </svg>
      );
    case 'unlock':
      return (
        <svg {...commonProps}>
          <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
          <path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.7" />
        </svg>
      );
    default:
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

export default Icon;
