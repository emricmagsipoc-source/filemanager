import React from 'react';
import Button from './Button';
import Icon from './Icon';

export function EmptyState({
  icon = 'folder',
  title,
  subtitle,
  actionLabel,
  onAction,
  actionIcon = 'plus',
}) {
  return (
    <div
      className="card"
      style={{
        padding: '48px 24px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: '12px',
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 'var(--radius-xl)',
          backgroundColor: 'var(--accent-soft)',
          color: 'var(--accent-primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 4,
        }}
      >
        <Icon name={icon} size={26} />
      </div>
      <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</h3>
      {subtitle && (
        <p
          style={{
            fontSize: 13.5,
            color: 'var(--text-secondary)',
            maxWidth: 400,
            lineHeight: 1.55,
          }}
        >
          {subtitle}
        </p>
      )}
      {actionLabel && onAction && (
        <div style={{ marginTop: 8 }}>
          <Button variant="primary" icon={actionIcon} onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

export default EmptyState;
