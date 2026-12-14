import React, { useMemo } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useFiles } from '../../hooks/useFiles';
import { CATEGORY_META, FILE_CATEGORIES } from '../../utils/constants';
import { formatBytes } from '../../utils/formatters';
import Icon from '../common/Icon';

export function StorageMeter() {
  const { isAuthenticated } = useAuth();
  const { items, storageUsed, storageQuota } = useFiles();

  const percentage = Math.min(100, Math.round((storageUsed / storageQuota) * 100));

  const segments = useMemo(() => {
    const totals = {};
    items.forEach((item) => {
      if (item.type !== 'file') return;
      const cat = item.category || FILE_CATEGORIES.OTHER;
      totals[cat] = (totals[cat] || 0) + (Number(item.size) || 0);
    });

    return Object.entries(totals)
      .filter(([, bytes]) => bytes > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([category, bytes]) => ({
        category,
        bytes,
        pct: Math.max((bytes / storageQuota) * 100, 1.5),
        meta: CATEGORY_META[category] || CATEGORY_META[FILE_CATEGORIES.OTHER],
      }));
  }, [items, storageQuota]);

  if (!isAuthenticated) {
    return (
      <section className="vd-storage" aria-label="Storage quota locked">
        <div className="vd-storage__header">
          <span className="vd-storage__title">
            <Icon name="hard-drive" size={14} />
            Storage
          </span>
          <span className="vd-storage__pct">—</span>
        </div>
        <div className="vd-storage__bar" aria-hidden="true" />
        <div className="vd-storage__meta">
          <span>Sign in to view vault</span>
          <span>—</span>
        </div>
      </section>
    );
  }

  return (
    <section className="vd-storage" aria-label="Storage quota">
      <div className="vd-storage__header">
        <span className="vd-storage__title">
          <Icon name="hard-drive" size={14} />
          Storage
        </span>
        <span className="vd-storage__pct">{percentage}%</span>
      </div>

      <div
        className="vd-storage__bar"
        role="progressbar"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        title={`${formatBytes(storageUsed)} of ${formatBytes(storageQuota, 0)} used`}
      >
        {segments.map((seg) => (
          <div
            key={seg.category}
            className="vd-storage__segment"
            style={{ width: `${seg.pct}%`, backgroundColor: seg.meta.color }}
            title={`${seg.meta.label}: ${formatBytes(seg.bytes)}`}
          />
        ))}
      </div>

      <div className="vd-storage__meta">
        <span>{formatBytes(storageUsed)} used</span>
        <span>{formatBytes(storageQuota, 0)}</span>
      </div>

      {segments.length > 0 && (
        <div className="vd-storage__legend">
          {segments.slice(0, 3).map((seg) => (
            <span key={seg.category} className="vd-storage__legend-item">
              <span
                className="vd-storage__dot"
                style={{ backgroundColor: seg.meta.color }}
              />
              {seg.meta.label}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

export default StorageMeter;
