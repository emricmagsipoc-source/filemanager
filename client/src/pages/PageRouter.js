import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { useFiles } from '../hooks/useFiles';
import { PAGES } from '../utils/constants';
import ContentSkeleton from '../components/common/Skeleton';
import Dashboard from './Dashboard';
import DocStudio from './DocStudio';
import MyFiles from './MyFiles';
import Settings from './Settings';
import Starred from './Starred';
import Trash from './Trash';

export function PageRouter() {
  const { isAuthenticated, isAuthLoading, authTransition } = useAuth();
  const { currentPage, viewMode, isLoading, isUploading, loadingState } = useFiles();

  const showSkeleton = Boolean(
    !isAuthenticated ||
      isAuthLoading ||
      authTransition?.active ||
      isLoading ||
      isUploading ||
      loadingState?.active
  );
  if (showSkeleton) {
    return <ContentSkeleton page={currentPage} viewMode={viewMode} />;
  }

  switch (currentPage) {
    case PAGES.FILES:
      return <MyFiles />;
    case PAGES.STARRED:
      return <Starred />;
    case PAGES.TRASH:
      return <Trash />;
    case PAGES.EDITOR:
      return <DocStudio />;
    case PAGES.SETTINGS:
      return <Settings />;
    case PAGES.DASHBOARD:
    default:
      return <Dashboard />;
  }
}

export default PageRouter;
