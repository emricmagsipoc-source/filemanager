import React from 'react';
import { AuthProvider } from './context/AuthContext';
import { InstallPromptProvider } from './context/InstallPromptContext';
import { FileProvider } from './context/FileContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import MainLayout from './components/layout/MainLayout';
import PageRouter from './pages/PageRouter';
import FilePreview from './components/files/FilePreview';
import ToastContainer from './components/common/ToastContainer';
import { GlobalFloatActions } from './components/common/FloatButton';
import LoadingOverlay from './components/common/LoadingOverlay';
import './App.css';

function App() {
  return (
    <AuthProvider>
      <InstallPromptProvider>
        <ProtectedRoute>
          <FileProvider>
            <MainLayout>
              <PageRouter />
            </MainLayout>
            <FilePreview />
            <ToastContainer />
            <GlobalFloatActions />
            <LoadingOverlay />
          </FileProvider>
        </ProtectedRoute>
      </InstallPromptProvider>
    </AuthProvider>
  );
}

export default App;
