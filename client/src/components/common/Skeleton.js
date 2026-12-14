import React from 'react';
import { PAGES } from '../../utils/constants';
import './Skeleton.css';

function Skel({ width = '100%', height = 14, className = '', style = {} }) {
  return (
    <span
      className={`vd-skel ${className}`.trim()}
      style={{ width, height, display: 'block', ...style }}
      aria-hidden="true"
    />
  );
}

function DashboardSkeleton() {
  return (
    <>
      <div className="vd-skel-head">
        <div className="flex-col gap-2">
          <Skel width={180} height={24} />
          <Skel width={290} height={13} />
        </div>
        <div className="flex items-center gap-2">
          <Skel width={128} height={36} className="vd-skel--btn" />
          <Skel width={124} height={36} className="vd-skel--btn" />
        </div>
      </div>

      <div className="vd-skel-kpi-grid">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="vd-skel-kpi">
            <div className="flex-col gap-2" style={{ flex: 1 }}>
              <Skel width="55%" height={12} />
              <Skel width="40%" height={24} />
            </div>
            <Skel width={42} height={42} style={{ borderRadius: 12, flexShrink: 0 }} />
          </div>
        ))}
      </div>

      <div className="vd-skel-dash-grid">
        <div className="vd-skel-card">
          <div className="flex items-center justify-between">
            <Skel width={130} height={16} />
            <Skel width={64} height={26} />
          </div>
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="vd-skel-row" style={{ paddingInline: 0 }}>
              <div className="flex items-center gap-3" style={{ flex: 1 }}>
                <Skel width={32} height={32} />
                <div className="flex-col gap-1" style={{ flex: 1 }}>
                  <Skel width="62%" height={13} />
                  <Skel width="34%" height={10} />
                </div>
              </div>
              <Skel width={58} height={26} />
            </div>
          ))}
        </div>

        <div className="flex-col gap-4">
          <div className="vd-skel-card">
            <div className="flex items-center justify-between">
              <Skel width={150} height={16} />
              <Skel width={90} height={12} />
            </div>
            <Skel width="100%" height={10} className="vd-skel--pill" />
            <Skel width="80%" height={13} />
            <Skel width="65%" height={13} />
          </div>

          <div className="vd-skel-card">
            <Skel width={120} height={16} />
            <div className="flex items-center gap-3">
              <Skel width="33%" height={36} className="vd-skel--btn" />
              <Skel width="33%" height={36} className="vd-skel--btn" />
              <Skel width="33%" height={36} className="vd-skel--btn" />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function FilesSkeleton({ viewMode = 'grid', showToolbar = true }) {
  return (
    <>
      {showToolbar ? (
        <div className="vd-skel-toolbar">
          <div className="flex items-center gap-2">
            <Skel width={74} height={26} />
            <Skel width={96} height={26} />
          </div>
          <div className="flex items-center gap-2">
            <Skel width={105} height={32} className="vd-skel--btn" />
            <Skel width={108} height={32} className="vd-skel--btn" />
            <Skel width={118} height={32} className="vd-skel--btn" />
            <Skel width={66} height={32} className="vd-skel--btn" />
          </div>
        </div>
      ) : (
        <div className="vd-skel-head">
          <div className="flex-col gap-2">
            <Skel width={160} height={24} />
            <Skel width={260} height={13} />
          </div>
          <Skel width={120} height={36} className="vd-skel--btn" />
        </div>
      )}

      {viewMode === 'list' ? (
        <div className="vd-skel-card" style={{ padding: 0 }}>
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="vd-skel-row">
              <div className="flex items-center gap-3" style={{ flex: 1 }}>
                <Skel width={32} height={32} />
                <Skel width="42%" height={14} />
              </div>
              <Skel width={70} height={12} />
              <Skel width={90} height={12} />
              <Skel width={84} height={24} />
            </div>
          ))}
        </div>
      ) : (
        <div className="vd-skel-file-grid">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((card) => (
            <div key={card} className="vd-skel-file-card">
              <div className="flex items-center justify-between">
                <Skel width={40} height={40} style={{ borderRadius: 10 }} />
                <Skel width={26} height={26} className="vd-skel--circle" />
              </div>
              <div className="flex-col gap-2">
                <Skel width="78%" height={14} />
                <div className="flex items-center justify-between">
                  <Skel width="32%" height={11} />
                  <Skel width="42%" height={11} />
                </div>
              </div>
              <div
                className="flex items-center justify-end gap-2"
                style={{ paddingTop: 8, borderTop: '1px solid var(--border-hairline)' }}
              >
                <Skel width={24} height={24} />
                <Skel width={24} height={24} />
                <Skel width={24} height={24} />
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function SettingsSkeleton() {
  return (
    <>
      <div className="vd-skel-head">
        <div className="flex-col gap-2">
          <Skel width={130} height={24} />
          <Skel width={320} height={13} />
        </div>
      </div>

      <div className="vd-skel-settings-grid">
        {[0, 1, 2, 3].map((panel) => (
          <div key={panel} className="vd-skel-card">
            <div className="flex-col gap-2">
              <Skel width={150} height={16} />
              <Skel width="72%" height={12} />
            </div>
            <div className="flex items-center gap-3">
              <Skel width="50%" height={60} style={{ borderRadius: 12 }} />
              <Skel width="50%" height={60} style={{ borderRadius: 12 }} />
            </div>
            <Skel width="46%" height={34} className="vd-skel--btn" />
          </div>
        ))}
      </div>
    </>
  );
}

function EditorSkeleton() {
  return (
    <>
      <div className="vd-skel-toolbar">
        <div className="flex items-center gap-3" style={{ flex: 1 }}>
          <Skel width={96} height={32} className="vd-skel--btn" />
          <Skel width={220} height={34} />
          <Skel width={92} height={22} className="vd-skel--pill" />
        </div>
        <div className="flex items-center gap-2">
          <Skel width={120} height={34} className="vd-skel--btn" />
          <Skel width={128} height={34} className="vd-skel--btn" />
        </div>
      </div>

      <div className="vd-skel-toolbar" style={{ justifyContent: 'center' }}>
        {[0, 1, 2, 3, 4, 5, 6].map((btn) => (
          <Skel key={btn} width={34} height={30} />
        ))}
      </div>

      <div
        className="vd-skel-card"
        style={{ maxWidth: 820, width: '100%', margin: '0 auto', minHeight: 420, padding: '36px 40px' }}
      >
        <Skel width="52%" height={28} />
        <Skel width="94%" height={14} />
        <Skel width="88%" height={14} />
        <Skel width="76%" height={14} />
        <div style={{ height: 12 }} />
        <Skel width="38%" height={20} />
        <Skel width="92%" height={14} />
        <Skel width="85%" height={14} />
        <Skel width="64%" height={14} />
      </div>
    </>
  );
}

export function ContentSkeleton({ page = PAGES.DASHBOARD, viewMode = 'grid' }) {
  return (
    <div
      className="vd-skeleton-page"
      data-testid="page-skeleton"
      aria-busy="true"
      aria-label="Loading page content"
    >
      {page === PAGES.DASHBOARD && <DashboardSkeleton />}
      {page === PAGES.FILES && <FilesSkeleton viewMode={viewMode} showToolbar />}
      {(page === PAGES.STARRED || page === PAGES.TRASH) && (
        <FilesSkeleton viewMode={viewMode} showToolbar={false} />
      )}
      {page === PAGES.EDITOR && <EditorSkeleton />}
      {page === PAGES.SETTINGS && <SettingsSkeleton />}
    </div>
  );
}

export default ContentSkeleton;
