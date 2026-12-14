import React, { useMemo } from 'react';
import { CATEGORY_META, FILE_CATEGORIES } from '../../utils/constants';
import { formatBytes } from '../../utils/formatters';

// Local vault capacity target (100 GiB)
const LOCAL_DB_CAPACITY_LIMIT_BYTES = 100 * 1024 * 1024 * 1024;
const DEFAULT_USER_QUOTA_BYTES = 512 * 1024 * 1024;

function clampPct(value) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(100, Math.max(0, value));
}

export function AdminTelemetryCharts({
  usersList = [],
  allFiles = [],
  allFolders = [],
  vaultJoins = [],
  totalStorageUsed = 0,
}) {
  // 1. Vault database RAM / storage payload breakdown vs 100 GB capacity limit
  const vaultMetrics = useMemo(() => {
    let rawSyncedBytes = 0;
    let estimatedPayload = 0;
    let chunkedDocsCount = 0;
    let legacyLocalCount = 0;

    allFiles.forEach((f) => {
      const size = Number(f.size) || 0;
      const isStoredBinary =
        Boolean(f.inlineDataUrl) || (Number(f.chunkCount) || 0) > 0;

      if (isStoredBinary) {
        rawSyncedBytes += size;
        // Base64 encoding adds ~33.3% overhead + ~512B per chunk/file metadata document
        const chunks = Number(f.chunkCount) || 0;
        chunkedDocsCount += chunks + 1;
        estimatedPayload += Math.round(size * 1.34) + (chunks + 1) * 512;
      } else {
        legacyLocalCount += 1;
        estimatedPayload += 512; // Metadata document only
      }
    });

    // Include folder & join & user metadata docs (~512B each)
    const metaDocsCount = usersList.length + allFolders.length + vaultJoins.length;
    estimatedPayload += metaDocsCount * 512;

    const pct = clampPct((estimatedPayload / LOCAL_DB_CAPACITY_LIMIT_BYTES) * 100);
    const remainingBytes = Math.max(0, LOCAL_DB_CAPACITY_LIMIT_BYTES - estimatedPayload);

    const status =
      pct >= 90
        ? { label: 'Critical Load', color: 'var(--color-danger)', soft: 'var(--color-danger-soft)' }
        : pct >= 70
        ? { label: 'High Usage', color: 'var(--color-warning)', soft: 'var(--color-warning-soft)' }
        : { label: 'Healthy', color: 'var(--color-success)', soft: 'var(--color-success-soft)' };

    const jsHeapUsed =
      typeof performance !== 'undefined' && performance.memory?.usedJSHeapSize
        ? performance.memory.usedJSHeapSize
        : null;
    const jsHeapLimit =
      typeof performance !== 'undefined' && performance.memory?.jsHeapSizeLimit
        ? performance.memory.jsHeapSizeLimit
        : null;

    return {
      rawSyncedBytes,
      estimatedPayload,
      remainingBytes,
      pct,
      totalDocs: chunkedDocsCount + metaDocsCount,
      legacyLocalCount,
      status,
      jsHeapUsed,
      jsHeapLimit,
    };
  }, [allFiles, allFolders.length, usersList.length, vaultJoins.length]);

  // 2. Per-User Storage Utilization vs Assigned Quota
  const userQuotaBars = useMemo(() => {
    const usedByOwner = new Map();
    allFiles.forEach((f) => {
      if (!f.trashed && f.owner) {
        usedByOwner.set(f.owner, (usedByOwner.get(f.owner) || 0) + (Number(f.size) || 0));
      }
    });

    return usersList.map((u) => {
      const uid = u.uid || u.id;
      const computedUsed = usedByOwner.has(uid)
        ? usedByOwner.get(uid)
        : Number(u.storageUsed) || 0;
      const quota = Number(u.storageQuota) || DEFAULT_USER_QUOTA_BYTES;
      const pct = clampPct((computedUsed / quota) * 100);
      return {
        uid,
        name: u.name || u.email || 'User',
        email: u.email || '',
        used: computedUsed,
        quota,
        pct,
      };
    });
  }, [usersList, allFiles]);

  // 3. Vault File Category Donut Segments
  const categoryStats = useMemo(() => {
    const counts = new Map();
    let totalBytes = 0;

    allFiles.forEach((f) => {
      const cat = f.category || FILE_CATEGORIES.OTHER;
      const size = Number(f.size) || 0;
      totalBytes += size;
      const prev = counts.get(cat) || { count: 0, bytes: 0 };
      counts.set(cat, { count: prev.count + 1, bytes: prev.bytes + size });
    });

    const segments = Array.from(counts.entries())
      .map(([cat, stats]) => {
        const meta = CATEGORY_META[cat] || CATEGORY_META[FILE_CATEGORIES.OTHER];
        return {
          cat,
          label: meta.label || cat,
          color: meta.color || 'var(--accent-primary)',
          count: stats.count,
          bytes: stats.bytes,
          sharePct:
            totalBytes > 0
              ? (stats.bytes / totalBytes) * 100
              : allFiles.length > 0
              ? (stats.count / allFiles.length) * 100
              : 0,
        };
      })
      .sort((a, b) => b.bytes - a.bytes || b.count - a.count);

    // Build SVG stroke-dasharray rings (r=42 -> C ≈ 263.89)
    const radius = 42;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    const rings = segments.map((seg) => {
      const length = (seg.sharePct / 100) * circumference;
      const item = {
        ...seg,
        dashArray: `${Math.max(length, 2)} ${circumference}`,
        dashOffset: -offset,
      };
      offset += length;
      return item;
    });

    return { segments: rings, totalBytes, activeCount: allFiles.filter((f) => !f.trashed).length, trashedCount: allFiles.filter((f) => f.trashed).length };
  }, [allFiles]);

  const gaugeRadius = 48;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCircumference * (1 - vaultMetrics.pct / 100);

  return (
    <section className="vd-charts-grid" aria-label="Vault System & Monitoring Charts">
      {/* Chart 1: Vault RAM & Database Capacity Monitor */}
      <article className="card vd-chart-card">
        <div className="vd-chart-card__head">
          <div>
            <h3 className="vd-chart-card__title">Vault RAM &amp; DB Capacity</h3>
            <p className="vd-chart-card__sub">
              Local Storage Tier &middot; 100 GB Capacity Limit
            </p>
          </div>
          <span
            className="badge"
            style={{
              backgroundColor: vaultMetrics.status.soft,
              color: vaultMetrics.status.color,
            }}
          >
            {vaultMetrics.status.label}
          </span>
        </div>

        <div className="vd-chart-gauge-row">
          <div className="vd-chart-gauge-wrap">
            <svg viewBox="0 0 120 120" className="vd-chart-svg-ring" aria-hidden="true">
              <defs>
                <linearGradient id="vdVaultRamGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--accent-primary)" />
                  <stop offset="100%" stopColor={vaultMetrics.status.color} />
                </linearGradient>
              </defs>
              <circle
                cx="60"
                cy="60"
                r={gaugeRadius}
                fill="none"
                stroke="var(--bg-subtle)"
                strokeWidth="10"
              />
              <circle
                cx="60"
                cy="60"
                r={gaugeRadius}
                fill="none"
                stroke="url(#vdVaultRamGrad)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={gaugeCircumference}
                strokeDashoffset={gaugeOffset}
                transform="rotate(-90 60 60)"
              />
            </svg>
            <div className="vd-chart-gauge-center">
              <span className="vd-chart-gauge-pct">{vaultMetrics.pct.toFixed(1)}%</span>
              <span className="vd-chart-gauge-cap">of 100 GB</span>
            </div>
          </div>

          <div className="vd-chart-metrics">
            <div className="vd-chart-metric-row">
              <span>Est. Vault Footprint</span>
              <strong className="mono">{formatBytes(vaultMetrics.estimatedPayload)}</strong>
            </div>
            <div className="vd-chart-metric-row">
              <span>Raw Uploaded Files</span>
              <strong className="mono">{formatBytes(totalStorageUsed)}</strong>
            </div>
            <div className="vd-chart-metric-row">
              <span>Capacity Remaining</span>
              <strong className="mono" style={{ color: 'var(--color-success)' }}>
                {formatBytes(vaultMetrics.remainingBytes)}
              </strong>
            </div>
            <div className="vd-chart-metric-row">
              <span>Vault Docs Indexed</span>
              <strong className="mono">{vaultMetrics.totalDocs}</strong>
            </div>
            {vaultMetrics.jsHeapUsed !== null && (
              <div className="vd-chart-metric-row">
                <span>Runtime JS Heap RAM</span>
                <strong className="mono">
                  {formatBytes(vaultMetrics.jsHeapUsed)} /{' '}
                  {formatBytes(vaultMetrics.jsHeapLimit)}
                </strong>
              </div>
            )}
          </div>
        </div>
      </article>

      {/* Chart 2: Per-User Storage & Quota Distribution */}
      <article className="card vd-chart-card">
        <div className="vd-chart-card__head">
          <div>
            <h3 className="vd-chart-card__title">User Storage &amp; Quota Load</h3>
            <p className="vd-chart-card__sub">
              Live vault consumption vs allocated limit ({userQuotaBars.length} users)
            </p>
          </div>
          <span className="badge mono">{formatBytes(totalStorageUsed)}</span>
        </div>

        {userQuotaBars.length === 0 ? (
          <div className="vd-chart-empty">No registered user accounts yet.</div>
        ) : (
          <div className="vd-chart-bars">
            {userQuotaBars.map((u) => {
              const barColor =
                u.pct >= 85
                  ? 'var(--color-danger)'
                  : u.pct >= 60
                  ? 'var(--color-warning)'
                  : 'var(--accent-primary)';
              return (
                <div key={u.uid} className="vd-chart-bar-item">
                  <div className="vd-chart-bar-top">
                    <span className="vd-chart-bar-name truncate" title={u.email}>
                      {u.name}
                    </span>
                    <span className="mono vd-chart-bar-val">
                      {formatBytes(u.used)} / {formatBytes(u.quota)} ({u.pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="vd-chart-bar-track">
                    <div
                      className="vd-chart-bar-fill"
                      style={{
                        width: `${Math.max(u.used > 0 ? 3 : 0, u.pct)}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </article>

      {/* Chart 3: Vault Category Breakdown */}
      <article className="card vd-chart-card">
        <div className="vd-chart-card__head">
          <div>
            <h3 className="vd-chart-card__title">Vault File Distribution</h3>
            <p className="vd-chart-card__sub">
              {categoryStats.activeCount} active &middot; {categoryStats.trashedCount} trashed
            </p>
          </div>
          <span className="badge mono">{allFiles.length} files</span>
        </div>

        {categoryStats.segments.length === 0 ? (
          <div className="vd-chart-empty">No files uploaded to the vault yet.</div>
        ) : (
          <div className="vd-chart-gauge-row">
            <div className="vd-chart-gauge-wrap">
              <svg viewBox="0 0 120 120" className="vd-chart-svg-ring" aria-hidden="true">
                <circle
                  cx="60"
                  cy="60"
                  r="42"
                  fill="none"
                  stroke="var(--bg-subtle)"
                  strokeWidth="12"
                />
                {categoryStats.segments.map((seg) => (
                  <circle
                    key={seg.cat}
                    cx="60"
                    cy="60"
                    r="42"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="12"
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    transform="rotate(-90 60 60)"
                  />
                ))}
              </svg>
              <div className="vd-chart-gauge-center">
                <span className="vd-chart-gauge-pct">{allFiles.length}</span>
                <span className="vd-chart-gauge-cap">Files</span>
              </div>
            </div>

            <div className="vd-chart-legend">
              {categoryStats.segments.map((seg) => (
                <div key={seg.cat} className="vd-chart-legend-row">
                  <span className="vd-chart-legend-left">
                    <span
                      className="vd-chart-legend-dot"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span>
                      {seg.label} ({seg.count})
                    </span>
                  </span>
                  <strong className="mono">{formatBytes(seg.bytes)}</strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </article>
    </section>
  );
}

export default AdminTelemetryCharts;
