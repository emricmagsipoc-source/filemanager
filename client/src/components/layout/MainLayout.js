import React, { useState } from 'react';
import Header from './Header';
import Sidebar from './Sidebar';
import './Layout.css';

export function MainLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div
        className={`mobile-backdrop ${sidebarOpen ? 'mobile-backdrop--visible' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <Header onOpenSidebar={() => setSidebarOpen(true)} />

      <main className="app-main">
        <div className="page-container">{children}</div>
      </main>
    </div>
  );
}

export default MainLayout;
