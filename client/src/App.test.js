import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import AdminPortal from './pages/AdminPortal';
import Login from './pages/Login';
import {
  base64ChunksToBlob,
  dataUrlToBlob,
  encodeFileForLocalStorage,
  resolveFileBlobForDownload,
} from './local/files';
import { FILE_CATEGORIES } from './utils/constants';
import { sanitizeFilename, sanitizeRichHtml } from './utils/security';
import {
  generateUniqueName,
  getFileCategory,
  isDescendantOrSelf,
  resolveDefaultFolderName,
  triggerDownload,
} from './utils/fileHelpers';
import { formatBytes } from './utils/formatters';

describe('DocuCore utility helpers', () => {
  test('formatBytes formats sizes accurately', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536, 1)).toBe('1.5 KB');
    expect(formatBytes(1024 * 1024)).toBe('1 MB');
  });

  test('generateUniqueName avoids collisions for files and folders', () => {
    expect(generateUniqueName('notes.txt', ['other.txt'], false)).toBe('notes.txt');
    expect(generateUniqueName('notes.txt', ['notes.txt'], false)).toBe('notes (1).txt');
    expect(
      generateUniqueName('notes.txt', ['notes.txt', 'notes (1).txt'], false)
    ).toBe('notes (2).txt');
    expect(generateUniqueName('Assets', ['assets'], true)).toBe('Assets (1)');
  });

  test('getFileCategory classifies common extensions and mime types', () => {
    expect(getFileCategory('photo.png', 'image/png')).toBe(FILE_CATEGORIES.IMAGE);
    expect(getFileCategory('clip.mp4', 'video/mp4')).toBe(FILE_CATEGORIES.VIDEO);
    expect(getFileCategory('report.pdf', 'application/pdf')).toBe(FILE_CATEGORIES.PDF);
    expect(getFileCategory('index.js', 'text/javascript')).toBe(FILE_CATEGORIES.CODE);
    expect(getFileCategory('Component.vue', 'text/plain')).toBe(FILE_CATEGORIES.CODE);
    expect(getFileCategory('script.kt', '')).toBe(FILE_CATEGORIES.CODE);
    expect(getFileCategory('bundle.zip', 'application/zip')).toBe(FILE_CATEGORIES.ARCHIVE);
    expect(getFileCategory('backup.tar.gz', '')).toBe(FILE_CATEGORIES.ARCHIVE);
    expect(getFileCategory('bundle.7z', '')).toBe(FILE_CATEGORIES.ARCHIVE);
  });

  test('isDescendantOrSelf prevents circular folder moves', () => {
    const tree = [
      { id: 'f1', type: 'folder', parentId: null },
      { id: 'f2', type: 'folder', parentId: 'f1' },
      { id: 'f3', type: 'folder', parentId: 'f2' },
    ];
    expect(isDescendantOrSelf(tree, 'f1', 'f1')).toBe(true);
    expect(isDescendantOrSelf(tree, 'f1', 'f3')).toBe(true);
    expect(isDescendantOrSelf(tree, 'f3', 'f1')).toBe(false);
    expect(isDescendantOrSelf(tree, 'f1', null)).toBe(false);
  });
  test('encodeFileForLocalStorage encodes small files inline, chunks medium files, and marks >20MB device-only', async () => {
    const smallFile = new File(['hello local'], 'hello.txt', { type: 'text/plain' });
    const resSmall = await encodeFileForLocalStorage('uid-1', smallFile, 'hello.txt');
    expect(resSmall.storageMode).toBe('local-inline');
    expect(resSmall.inlineDataUrl).toMatch(/^data:text\/plain;base64,/);

    const decoded = dataUrlToBlob(resSmall.inlineDataUrl);
    expect(decoded.size).toBe(smallFile.size);

    const mediumBlob = new Blob([new Uint8Array(700 * 1024)], { type: 'image/jpeg' });
    const resChunked = await encodeFileForLocalStorage('uid-1', mediumBlob, 'photo.jpg');
    expect(resChunked.storageMode).toBe('local-chunked');
    expect(resChunked.chunkCount).toBe(2);
    const reassembled = base64ChunksToBlob(resChunked.chunks, 'image/jpeg');
    expect(reassembled.size).toBe(mediumBlob.size);

    const hugeBlob = new Blob([new Uint8Array(51 * 1024 * 1024)], { type: 'application/octet-stream' });
    const resHuge = await encodeFileForLocalStorage('uid-1', hugeBlob, 'huge.bin');
    expect(resHuge.storageMode).toBe('local-device-only');
    expect(resHuge.chunkCount).toBe(0);
  });

  test('resolveDefaultFolderName maps file types to default folders', () => {
    expect(resolveDefaultFolderName('photo.png', 'image/png')).toBe('Pictures');
    expect(resolveDefaultFolderName('clip.mp4', 'video/mp4')).toBe('Videos');
    expect(resolveDefaultFolderName('song.mp3', 'audio/mpeg')).toBe('Audio');
    expect(resolveDefaultFolderName('report.pdf', 'application/pdf')).toBe('Docs');
    expect(resolveDefaultFolderName('notes.docx', '')).toBe('Docs');
    expect(resolveDefaultFolderName('app.js', 'text/javascript')).toBe('Codes');
    expect(resolveDefaultFolderName('backup.zip', 'application/zip')).toBe('Archives');
    expect(resolveDefaultFolderName('random.bin', 'application/octet-stream')).toBe('Others');
  });

  test('resolveFileBlobForDownload resolves inline data URLs and triggers download safely', async () => {
    const inlineText = 'data:text/plain;base64,SGVsbG8gRG9jdUNvcmU=';
    const saved = [];
    const blob = await resolveFileBlobForDownload(
      { id: 'file_inline_1', name: 'hello.txt', mimeType: 'text/plain', inlineDataUrl: inlineText },
      {
        getLocalBlob: async () => null,
        saveLocalBlob: async (id, b) => saved.push({ id, size: b.size }),
      }
    );
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.size).toBe(14);
    expect(saved).toEqual([{ id: 'file_inline_1', size: 14 }]);

    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = jest.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = jest.fn();
    triggerDownload(blob, 'hello.txt');
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
  });
});

describe('DocuCore App integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    document.documentElement.removeAttribute('data-theme');
  });

  test('renders User splash screen then Dashboard with seeded items on first launch', async () => {
    render(<App />);

    expect(screen.getByText('DocuCore')).toBeInTheDocument();
    expect(screen.getByText(/Preparing your workspace/i)).toBeInTheDocument();
    expect(await screen.findByText('Studio Overview', {}, { timeout: 6500 })).toBeInTheDocument();
    expect(await screen.findByText('Welcome-to-DocuCore.md', {}, { timeout: 6500 })).toBeInTheDocument();
  }, 15000);

  test('navigates to My Files, creates a folder, moves to Trash, and restores it', async () => {
    render(<App />);
    await screen.findByText('Welcome-to-DocuCore.md', {}, { timeout: 6500 });

    const nav = screen.getByRole('navigation');
    fireEvent.click(within(nav).getByRole('button', { name: /My Files/i }));

    expect(await screen.findByText('Design Assets', {}, { timeout: 6500 })).toBeInTheDocument();
    expect(screen.getByText('Documents')).toBeInTheDocument();
    expect(screen.getByText('Pictures')).toBeInTheDocument();
    expect(screen.getByText('Videos')).toBeInTheDocument();
    expect(screen.getByText('Codes')).toBeInTheDocument();
    expect(screen.getByText('Docs')).toBeInTheDocument();
    expect(screen.getByText('Others')).toBeInTheDocument();

    // Uploading a picture from root routes directly into Pictures
    const quickUpload = screen.getByLabelText('Quick upload files');
    fireEvent.change(quickUpload, {
      target: { files: [new File(['pngbytes'], 'holiday.png', { type: 'image/png' })] },
    });
    expect(await screen.findByText(/Uploaded "holiday\.png" to Pictures/i, {}, { timeout: 6500 })).toBeInTheDocument();
    expect(screen.queryByText('holiday.png')).not.toBeInTheDocument();

    const picturesFolder = await screen.findByText('Pictures', {}, { timeout: 6500 });
    fireEvent.click(picturesFolder);
    expect(await screen.findByText('holiday.png', {}, { timeout: 6500 })).toBeInTheDocument();
    const breadcrumbs = screen.getByLabelText(/Folder path/i);
    fireEvent.click(within(breadcrumbs).getByRole('button', { name: /My Files/i }));
    expect(await screen.findByText('Design Assets', {}, { timeout: 6500 })).toBeInTheDocument();

    // Create a new folder
    fireEvent.click(screen.getByRole('button', { name: /New Folder/i }));
    const folderInput = await screen.findByLabelText(/Folder name/i);
    fireEvent.change(folderInput, { target: { value: 'Client Deliverables' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Folder/i }));

    expect(await screen.findByText('Client Deliverables', {}, { timeout: 6500 })).toBeInTheDocument();

    // Soft delete to Trash
    fireEvent.click(
      screen.getByRole('button', { name: /Move Client Deliverables to Trash/i })
    );
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /Move to Trash/i }));

    await waitFor(
      () => {
        expect(screen.queryByTestId('page-skeleton')).not.toBeInTheDocument();
        expect(screen.queryByText('Client Deliverables')).not.toBeInTheDocument();
      },
      { timeout: 6500 }
    );

    // Navigate to Trash and restore it
    fireEvent.click(within(nav).getByRole('button', { name: /Trash/i }));
    expect(await screen.findByText('Client Deliverables', {}, { timeout: 6500 })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Restore/i }));

    await waitFor(
      () => {
        expect(screen.getByText('Trash is empty')).toBeInTheDocument();
      },
      { timeout: 6500 }
    );

    // Confirm restored back in My Files
    fireEvent.click(within(nav).getByRole('button', { name: /My Files/i }));
    expect(await screen.findByText('Client Deliverables', {}, { timeout: 6500 })).toBeInTheDocument();
  }, 25000);

  test('toggles dark and light theme via Header button', async () => {
    render(<App />);
    await screen.findByText('Studio Overview', {}, { timeout: 6500 });

    const themeBtn = screen.getByRole('button', { name: /Switch to dark theme/i });
    fireEvent.click(themeBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    const lightBtn = screen.getByRole('button', { name: /Switch to light theme/i });
    fireEvent.click(lightBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    await waitFor(
      () => {
        expect(screen.queryByTestId('page-skeleton')).not.toBeInTheDocument();
      },
      { timeout: 6500 }
    );
  }, 15000);

  test('searches files, clears search, and allows navigating to other pages', async () => {
    render(<App />);
    await screen.findByText('Studio Overview', {}, { timeout: 6500 });

    const searchInput = screen.getByLabelText(/Search files and folders/i);
    fireEvent.change(searchInput, { target: { value: 'Welcome' } });

    expect(await screen.findByText('Welcome-to-DocuCore.md', {}, { timeout: 6500 })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Clear Search/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear search', exact: true }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Clear Search/i })).not.toBeInTheDocument();
    });

    const nav = screen.getByRole('navigation');
    fireEvent.click(within(nav).getByRole('button', { name: /Dashboard/i }));
    expect(await screen.findByText('Studio Overview', {}, { timeout: 6500 })).toBeInTheDocument();
  }, 15000);

  test('renders global FloatButtons across pages and opens Help & Quick Actions', async () => {
    render(<App />);
    await screen.findByText('Studio Overview', {}, { timeout: 6500 });

    const helpBtn = screen.getByRole('button', { name: /Open help and workspace guide/i });
    const quickBtn = screen.getByRole('button', { name: /Toggle quick actions menu/i });

    expect(helpBtn).toBeInTheDocument();
    expect(quickBtn).toBeInTheDocument();

    fireEvent.click(quickBtn);
    expect(await screen.findByRole('menu', { name: /Quick workspace actions/i })).toBeInTheDocument();

    fireEvent.click(helpBtn);
    expect(await screen.findByText('DocuCore Help & Quick Guide')).toBeInTheDocument();

    const nav = screen.getByRole('navigation');
    fireEvent.click(within(nav).getByRole('button', { name: /Settings/i }));
    expect(screen.getByRole('button', { name: /Open help and workspace guide/i })).toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.queryByTestId('page-skeleton')).not.toBeInTheDocument();
      },
      { timeout: 6500 }
    );
  }, 15000);

  test('shows ContentSkeleton and LoadingOverlay while loading and reveals content only after loading ends', async () => {
    render(<App />);
    await screen.findByText('Studio Overview', {}, { timeout: 6500 });

    const nav = screen.getByRole('navigation');
    fireEvent.click(within(nav).getByRole('button', { name: /My Files/i }));

    expect(screen.getByRole('status', { name: /Opening My Files/i })).toBeInTheDocument();
    expect(screen.getByTestId('page-skeleton')).toBeInTheDocument();
    expect(screen.queryByText('Design Assets')).not.toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.queryByRole('status', { name: /Opening My Files/i })).not.toBeInTheDocument();
        expect(screen.queryByTestId('page-skeleton')).not.toBeInTheDocument();
        expect(screen.getByText('Design Assets')).toBeInTheDocument();
      },
      { timeout: 6500 }
    );

    const sortSelect = screen.getByLabelText(/Sort files by/i);
    fireEvent.change(sortSelect, { target: { value: 'size' } });
    expect(screen.getByRole('status', { name: /Sorting items/i })).toBeInTheDocument();
    expect(screen.getByTestId('page-skeleton')).toBeInTheDocument();
    expect(screen.queryByText('Design Assets')).not.toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.queryByRole('status', { name: /Sorting items/i })).not.toBeInTheDocument();
        expect(screen.queryByTestId('page-skeleton')).not.toBeInTheDocument();
        expect(screen.getByText('Design Assets')).toBeInTheDocument();
      },
      { timeout: 6500 }
    );
  }, 15000);

  test('opens a file with View & Edit in Doc Studio, edits it, and saves back to Vault', async () => {
    render(<App />);
    await screen.findByText('Welcome-to-DocuCore.md', {}, { timeout: 6500 });

    fireEvent.click(
      screen.getByRole('button', { name: /View and edit Welcome-to-DocuCore\.md/i })
    );

    const titleInput = await screen.findByLabelText(/Document title/i, {}, { timeout: 6500 });
    expect(titleInput).toHaveValue('Welcome-to-DocuCore.md');

    const sourceEditor = await screen.findByLabelText(/Document source editor/i, {}, { timeout: 6500 });
    fireEvent.change(sourceEditor, { target: { value: '# Updated Heading\n\nEdited in Doc Studio.' } });
    expect(screen.getByText('Unsaved edits')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Save to Vault/i }));

    expect(await screen.findByText('Saved in Vault', {}, { timeout: 6500 })).toBeInTheDocument();

    // Test zoom - and + controls inside Doc Studio
    const zoomInBtn = screen.getByRole('button', { name: /Zoom in/i });
    const zoomOutBtn = screen.getByRole('button', { name: /Zoom out/i });
    const resetZoomBtn = screen.getByRole('button', { name: /Reset zoom/i });
    expect(resetZoomBtn).toHaveTextContent('100%');

    fireEvent.click(zoomInBtn);
    expect(resetZoomBtn).toHaveTextContent('110%');

    fireEvent.click(zoomOutBtn);
    expect(resetZoomBtn).toHaveTextContent('100%');

    fireEvent.click(zoomOutBtn);
    expect(resetZoomBtn).toHaveTextContent('90%');

    fireEvent.click(resetZoomBtn);
    expect(resetZoomBtn).toHaveTextContent('100%');
  }, 15000);

  test('keeps User sidebar free of Admin Console and separates User vs Admin Login & Portal', async () => {
    render(<App />);
    await screen.findByText('Studio Overview', {}, { timeout: 6500 });

    const nav = screen.getByRole('navigation');
    expect(within(nav).queryByRole('button', { name: /Admin Console/i })).not.toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: /Dashboard/i })).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: /My Files/i })).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: /Doc Studio/i })).toBeInTheDocument();

    // Render User Login directly: clean user-only form (no Admin Login tab, no Create one, no Google)
    const { unmount: unmountUserLogin } = render(
      <AuthProvider>
        <Login />
      </AuthProvider>
    );

    expect(screen.getByText('Welcome back')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Admin Login/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Create one/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Continue with Google/i)).not.toBeInTheDocument();
    unmountUserLogin();

    // Render Admin Login directly (for /adminfilemanager)
    render(
      <AuthProvider>
        <Login forceAdminPortal />
      </AuthProvider>
    );
    expect(screen.getByLabelText(/Email address/i)).toHaveValue('admin@docucore.web');
    const loginPwInput = screen.getByLabelText(/^Password$/i);
    expect(loginPwInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: /Show password/i }));
    expect(loginPwInput).toHaveAttribute('type', 'text');
    expect(screen.queryByText(/Create one/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Continue with Google/i)).not.toBeInTheDocument();

    // Render separate AdminPortal
    render(
      <AuthProvider>
        <AdminPortal />
      </AuthProvider>
    );
    expect(screen.getByText('System Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Admin Portal')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add User/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Users & Access Control/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Join User to Main User/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Users & Access/i }));
    expect(screen.getByText(/Users & Access Control/i)).toBeInTheDocument();
    expect(screen.getByText(/Vault Join Activity/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Select user to join/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Join to Owner/i })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByText(/Syncing workspace data/i)).not.toBeInTheDocument();
    });
  }, 15000);

  test('shows DocuCore IDs and supports user-initiated vault join requests approved by the owner', async () => {
    window.localStorage.setItem('docucore_demo_session', 'user');
    window.localStorage.removeItem('docucore_vault_joins');
    window.localStorage.setItem(
      'docucore_directory_users',
      JSON.stringify([
        {
          id: 'local-studio-user',
          uid: 'local-studio-user',
          docId: 'DOC-00001',
          name: 'Studio User',
          email: 'user@docucore.app',
          role: 'user',
          storageUsed: 0,
          storageQuota: 10 * 1024 * 1024 * 1024,
        },
        {
          id: 'u_maria',
          uid: 'u_maria',
          docId: 'DOC-00002',
          name: 'Maria Santos',
          email: 'maria@docucore.app',
          role: 'user',
          managedPassword: 'secret123',
          storageUsed: 0,
          storageQuota: 10 * 1024 * 1024 * 1024,
        },
      ])
    );

    const { unmount } = render(<App />);
    await screen.findByText('Studio Overview', {}, { timeout: 6500 });

    // The signed-in user can see their own DocuCore ID.
    fireEvent.click(screen.getByRole('button', { name: /Account menu/i }));
    expect(screen.getByText(/ID: DOC-00001/i)).toBeInTheDocument();

    // Request to join another account vault by entering that account DocuCore ID.
    fireEvent.click(screen.getByRole('menuitem', { name: /Requests & Access/i }));
    let dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('tab', { name: /^Joined/i }));
    fireEvent.change(within(dialog).getByLabelText(/Join a Vault by Owner ID/i), {
      target: { value: 'DOC-00002' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Send Join Request/i }));

    await waitFor(() => {
      const joins = JSON.parse(window.localStorage.getItem('docucore_vault_joins') || '[]');
      const join = joins.find(
        (j) => j.ownerUid === 'u_maria' && j.memberUid === 'local-studio-user'
      );
      expect(join).toBeTruthy();
      expect(join.status).toBe('pending');
    });

    unmount();

    // Sign in as the vault owner (Maria) and accept the incoming request.
    window.localStorage.setItem('docucore_demo_session', 'none');
    render(<App />);
    await screen.findByText('Welcome back', {}, { timeout: 6500 });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'maria@docucore.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'secret123' },
    });
    dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^Sign In$/i }));

    const demoNotice = await screen.findByText(/Demo mode code:/i);
    const demoCode = demoNotice.textContent.match(/(\d{6})/)[1];
    fireEvent.change(screen.getByLabelText(/6-digit verification code/i), {
      target: { value: demoCode },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Verify Code$/i }));
    await screen.findByText('Studio Overview', {}, { timeout: 6500 });

    fireEvent.click(screen.getByRole('button', { name: /Account menu/i }));
    expect(await screen.findByText(/ID: DOC-00002/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: /Requests & Access/i }));

    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Studio User/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Approve$/i }));

    await waitFor(() => {
      const joins = JSON.parse(window.localStorage.getItem('docucore_vault_joins') || '[]');
      const join = joins.find(
        (j) => j.ownerUid === 'u_maria' && j.memberUid === 'local-studio-user'
      );
      expect(join.status).toBe('approved');
    });
  }, 20000);

  test('routes /adminfilemanager directly to Admin Sign In and Admin Portal', async () => {
    window.localStorage.setItem('docucore_demo_session', 'none');
    window.history.pushState({}, '', '/adminfilemanager');

    const { unmount } = render(<App />);

    // Dedicated Admin Login at /adminfilemanager (no User Login tab)
    expect(screen.getByText('Admin Sign In')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /User Login/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Email address/i)).toHaveValue('admin@docucore.web');

    fireEvent.click(screen.getByRole('button', { name: /Sign In as Admin/i }));
    expect(await screen.findByText('Verifying Admin access…')).toBeInTheDocument();
    expect(screen.queryByText('System Dashboard')).not.toBeInTheDocument();
    expect(await screen.findByText('System Dashboard', {}, { timeout: 6500 })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/adminfilemanager');
    unmount();

    // Non-admin user visiting /adminfilemanager cannot access AdminPortal
    window.localStorage.setItem('docucore_demo_session', 'user');
    window.history.pushState({}, '', '/adminfilemanager');
    render(<App />);
    expect(screen.getByText('Admin Sign In')).toBeInTheDocument();
    expect(screen.queryByText('System Dashboard')).not.toBeInTheDocument();
  }, 15000);

  test('renders account/profile/login dropdown beside dark mode toggle in Header', async () => {
    window.localStorage.setItem(
      'docucore_directory_users',
      JSON.stringify([
        {
          id: 'u_maria',
          uid: 'u_maria',
          name: 'Maria Santos',
          email: 'maria@docucore.app',
          role: 'user',
          managedPassword: 'secret123',
          storageUsed: 0,
          storageQuota: 10 * 1024 * 1024 * 1024,
        },
      ])
    );

    render(<App />);
    await screen.findByText('Studio Overview', {}, { timeout: 6500 });

    // Sidebar no longer renders Sign out card
    const navAside = screen.getByLabelText('Primary navigation');
    expect(within(navAside).queryByRole('button', { name: /Sign out/i })).not.toBeInTheDocument();

    // Account menu trigger sits beside dark mode toggle in Header
    const accountBtn = screen.getByRole('button', { name: /Account menu/i });
    fireEvent.click(accountBtn);

    expect(screen.getByRole('menuitem', { name: /^Profile$/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /^Settings$/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Sign out/i })).toBeInTheDocument();

    // Opening Profile modal
    fireEvent.click(screen.getByRole('menuitem', { name: /^Profile$/i }));
    expect(await screen.findByText('Account Profile')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Open Settings/i }));
    expect(await screen.findByText('Appearance', {}, { timeout: 6500 })).toBeInTheDocument();

    // Sign out locks all content into skeleton and opens Login modal
    fireEvent.click(screen.getByRole('button', { name: /Account menu/i }));
    expect(screen.queryByRole('menuitem', { name: /Login \/ Switch Account/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: /Sign out/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Welcome back')).toBeInTheDocument();
    expect(screen.queryByText('Appearance')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Loading page content')).toBeInTheDocument();

    // Closing floating modal keeps content locked in skeleton and exposes Sign In button
    fireEvent.click(screen.getByRole('button', { name: /Close sign in modal/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Appearance')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Loading page content')).toBeInTheDocument();

    // Clicking a Sidebar nav item while logged out re-opens Login instead of unlocking content
    fireEvent.click(within(navAside).getByRole('button', { name: /My Files/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close sign in modal/i }));

    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    // Signing in triggers loading overlay + skeleton before revealing real content and hiding Login modal
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'maria@docucore.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'secret123' },
    });
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^Sign In$/i }));

    // Login now requires an email verification code
    expect(await screen.findByText('Verify your code')).toBeInTheDocument();
    const demoNotice = await screen.findByText(/Demo mode code:/i);
    const demoCode = demoNotice.textContent.match(/(\d{6})/)[1];
    fireEvent.change(screen.getByLabelText(/6-digit verification code/i), {
      target: { value: demoCode },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Verify Code$/i }));

    expect(await screen.findByText('Signing in to DocuCore…')).toBeInTheDocument();
    expect(screen.queryByText('Appearance')).not.toBeInTheDocument();
    expect(await screen.findByText('Appearance', {}, { timeout: 6500 })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  }, 15000);

  test('manages Requests & Access (approve/revoke) and Request to Admin from Header Account menu', async () => {
    window.localStorage.setItem(
      'docucore_vault_joins',
      JSON.stringify([
        {
          id: 'join_header_1',
          memberUid: 'user_maria',
          memberName: 'Maria Santos',
          memberEmail: 'maria@docucore.app',
          ownerUid: 'local-studio-user',
          ownerName: 'Studio User',
          ownerEmail: 'user@docucore.app',
          status: 'pending',
          createdAt: Date.now(),
        },
      ])
    );

    render(<App />);
    await screen.findByText('Studio Overview', {}, { timeout: 6500 });

    fireEvent.click(screen.getByRole('button', { name: /Account menu/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Requests & Access/i }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Maria Santos')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /^Approve$/i }));
    const revokeBtn = await within(dialog).findByRole('button', { name: /^Revoke$/i });
    expect(revokeBtn).toBeInTheDocument();

    fireEvent.click(revokeBtn);
    expect(await within(dialog).findByRole('button', { name: /Re-Approve/i })).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('tab', { name: /Request to Admin/i }));
    const msgInput = within(dialog).getByLabelText(/Message to Admin/i);
    fireEvent.change(msgInput, { target: { value: 'Please increase my vault storage to 5 GB.' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Send Request to Admin/i }));

    expect(
      await within(dialog).findByText('Please increase my vault storage to 5 GB.')
    ).toBeInTheDocument();
  }, 15000);

  test('renders 3 aesthetic monitoring charts including Vault RAM & DB Capacity in AdminPortal', async () => {
    window.localStorage.setItem(
      'vaultdrive_items',
      JSON.stringify([
        {
          id: 'chart_file_1',
          name: 'photo-backup.png',
          type: 'file',
          category: 'image',
          parentId: null,
          size: 4 * 1024 * 1024,
          mimeType: 'image/png',
          storageMode: 'local-chunked',
          chunkCount: 9,
          starred: false,
          trashed: false,
          trashedAt: null,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      ])
    );
    window.localStorage.setItem('docucore_demo_session', 'admin');
    window.history.pushState({}, '', '/adminfilemanager');

    render(<App />);
    await screen.findByText('System Dashboard', {}, { timeout: 6500 });

    expect(screen.queryByText(/Users & Access Control/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Join User to Main User/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/User Requests to Admin/i)).not.toBeInTheDocument();
    expect(screen.getByText('Vault RAM & DB Capacity')).toBeInTheDocument();
    expect(screen.getByText('User Storage & Quota Load')).toBeInTheDocument();
    expect(screen.getByText('Vault File Distribution')).toBeInTheDocument();
    expect(screen.getByText('Phone & Device Tracking')).toBeInTheDocument();
    expect(screen.queryByText('Recent Vault Uploads')).not.toBeInTheDocument();
    expect(screen.getByText('System Health & Governance')).toBeInTheDocument();
    expect(screen.getByText('Recent Audit Activity')).toBeInTheDocument();
    expect(screen.getByText('Quick Admin Actions')).toBeInTheDocument();
    expect(screen.getByText(/100 GB Capacity Limit/i)).toBeInTheDocument();
  }, 15000);

  test('allows downloading user-uploaded files in both User App and Admin Portal Web', async () => {
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = jest.fn(() => 'blob:docucore-test-download');
    URL.revokeObjectURL = jest.fn();

    try {
      window.localStorage.setItem(
        'vaultdrive_items',
        JSON.stringify([
          {
            id: 'user_upload_1',
            name: 'user-report.txt',
            type: 'file',
            category: 'document',
            parentId: null,
            size: 14,
            mimeType: 'text/plain',
            inlineDataUrl: 'data:text/plain;base64,SGVsbG8gRG9jdUNvcmU=',
            starred: false,
            trashed: false,
            trashedAt: null,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        ])
      );
      window.localStorage.setItem('vaultdrive_initialized', 'true');

      const { unmount } = render(<App />);
      await screen.findByText('Studio Overview', {}, { timeout: 6500 });
      expect(await screen.findByText('user-report.txt')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Download user-report\.txt/i }));
      expect(await screen.findByText(/Downloading "user-report\.txt"/i)).toBeInTheDocument();
      expect(URL.createObjectURL).toHaveBeenCalled();
      unmount();

      // Admin Portal Web -> Vault Files can also download the uploaded user file
      window.localStorage.setItem('docucore_demo_session', 'admin');
      window.history.pushState({}, '', '/adminfilemanager');
      render(<App />);
      await screen.findByText('System Dashboard', {}, { timeout: 6500 });

      fireEvent.click(screen.getByRole('button', { name: /Vault Files/i }));
      expect(await screen.findByText('user-report.txt')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Download user-report\.txt/i }));
    expect(await screen.findByText(/Downloading "user-report\.txt"/i)).toBeInTheDocument();
    } finally {
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }
  }, 15000);

  test('sanitizeRichHtml & sanitizeFilename strip XSS and traversal vectors', () => {
    const dirty =
      '<h1 onclick="alert(1)">Title</h1><script>alert("xss")</script><img src="x" onerror="fetch(1)" /><a href="javascript:alert(2)">Bad</a><a href="https://example.com" target="_blank">Good</a>';
    const clean = sanitizeRichHtml(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('<h1>Title</h1>');
    expect(clean).toContain('rel="noopener noreferrer"');

    expect(sanitizeFilename('../../etc/passwd\u0000.txt')).toBe('._._etc_passwd.txt');
  });

  test('FilePreview offers Sync File from This Device for unsynced device-only items', async () => {
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = jest.fn(() => 'blob:synced-preview');
    URL.revokeObjectURL = jest.fn();

    try {
      window.localStorage.setItem(
        'vaultdrive_items',
        JSON.stringify([
          {
            id: 'unsynced_photo_1',
            name: 'IMG_0480.jpeg',
            type: 'file',
            category: 'image',
            parentId: null,
            size: 1024,
            mimeType: 'image/jpeg',
            storageMode: 'local-device-only',
            starred: false,
            trashed: false,
            trashedAt: null,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        ])
      );
      window.localStorage.setItem('vaultdrive_initialized', 'true');

      const { container } = render(<App />);
      await screen.findByText('IMG_0480.jpeg', {}, { timeout: 6500 });

      fireEvent.click(screen.getByRole('button', { name: /Preview IMG_0480\.jpeg/i }));
      expect(await screen.findByRole('dialog')).toBeInTheDocument();

      const syncBtn = await screen.findByRole('button', { name: /Sync File from This Device/i });
      expect(syncBtn).toBeInTheDocument();
      expect(
        screen.queryByText(/before cross-device chunk sync was enabled/i)
      ).not.toBeInTheDocument();

      const hiddenInput = container.querySelector('input[type="file"][hidden]') ||
        document.querySelector('div[role="dialog"] input[type="file"]');
      const replacementFile = new File(['hello-image'], 'IMG_0480.jpeg', { type: 'image/jpeg' });
      fireEvent.change(hiddenInput, { target: { files: [replacementFile] } });

      expect(
        await screen.findByText(/Synced "IMG_0480\.jpeg"/i, {}, { timeout: 6500 })
      ).toBeInTheDocument();
    } finally {
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }
  }, 15000);

  test('AdminPortal Users & Access Control provides a Delete action with confirmation modal', async () => {
    window.localStorage.setItem(
      'docucore_directory_users',
      JSON.stringify([
        {
          id: 'u_rina',
          uid: 'u_rina',
          name: 'Rina Rosales',
          email: 'rina.rosales@gmail.com',
          role: 'user',
          storageUsed: 0,
          storageQuota: 512 * 1024 * 1024,
        },
      ])
    );
    window.localStorage.setItem('docucore_demo_session', 'admin');
    window.history.pushState({}, '', '/adminfilemanager');

    render(<App />);
    await screen.findByText('System Dashboard', {}, { timeout: 6500 });

    fireEvent.click(screen.getByRole('button', { name: /Users & Access/i }));
    expect(await screen.findByText('rina.rosales@gmail.com')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Delete user rina\.rosales@gmail\.com/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Delete User Account')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /^Delete User$/i }));

    await waitFor(() => {
      expect(screen.queryByText('rina.rosales@gmail.com')).not.toBeInTheDocument();
    });
    expect(screen.getByText(/Deleted user rina\.rosales@gmail\.com/i)).toBeInTheDocument();
  }, 15000);

  test('Admin Dashboard tracks open phones/devices and can block/unblock login from a phone', async () => {
    window.localStorage.setItem('docucore_device_id', 'dev_phone_1');
    window.localStorage.setItem(
      'docucore_device_sessions',
      JSON.stringify([
        {
          id: 'dev_phone_1',
          deviceId: 'dev_phone_1',
          userUid: 'u_rina',
          userName: 'Rina Rosales',
          userEmail: 'rina.rosales@gmail.com',
          deviceType: 'Phone',
          os: 'Android',
          browser: 'Chrome',
          deviceLabel: 'Galaxy S24 · Chrome',
          screen: '390×844',
          isOnline: true,
          blocked: false,
          lastSeenAt: Date.now(),
          updatedAt: Date.now(),
        },
      ])
    );
    window.localStorage.setItem('docucore_demo_session', 'admin');
    window.history.pushState({}, '', '/adminfilemanager');

    const { unmount } = render(<App />);
    await screen.findByText('System Dashboard', {}, { timeout: 6500 });

    expect(await screen.findByText(/Rina Rosales's Galaxy S24 · Chrome/i)).toBeInTheDocument();
    expect(screen.getByText(/1 open now/i)).toBeInTheDocument();
    expect(screen.getByText('OPEN')).toBeInTheDocument();
    expect(screen.getByText(/Opened:/i)).toBeInTheDocument();
    expect(screen.getByText(/Closed: Currently open/i)).toBeInTheDocument();

    // Admin names the phone
    fireEvent.click(screen.getByRole('button', { name: /Rename device Galaxy S24/i }));
    const renameDialog = await screen.findByRole('dialog');
    fireEvent.change(within(renameDialog).getByLabelText(/Phone or Device Name/i), {
      target: { value: "Rina's iPhone 15 Pro" },
    });
    fireEvent.click(within(renameDialog).getByRole('button', { name: /Save Name/i }));
    expect(await screen.findByText("Rina's iPhone 15 Pro")).toBeInTheDocument();

    // Admin blocks the phone
    fireEvent.click(screen.getByRole('button', { name: /Block device Galaxy S24/i }));
    expect(await screen.findByText('BLOCKED')).toBeInTheDocument();
    unmount();

    // Blocked phone cannot sign in on the User portal
    window.localStorage.setItem('docucore_demo_session', 'none');
    window.history.pushState({}, '', '/');
    const { unmount: unmountUser } = render(<App />);

    const dialog = await screen.findByRole('dialog', {}, { timeout: 6500 });
    fireEvent.change(within(dialog).getByLabelText(/Email address/i), {
      target: { value: 'rina.rosales@gmail.com' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^Password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Sign In$/i }));

    expect(
      await screen.findByText(/phone\/device has been blocked by the administrator/i)
    ).toBeInTheDocument();
    unmountUser();

    // Admin unblocks the phone
    window.localStorage.setItem('docucore_demo_session', 'admin');
    window.history.pushState({}, '', '/adminfilemanager');
    render(<App />);
    await screen.findByText('System Dashboard', {}, { timeout: 6500 });

    fireEvent.click(await screen.findByRole('button', { name: /Unblock device Galaxy S24/i }));
    await waitFor(() => {
      expect(screen.queryByText('BLOCKED')).not.toBeInTheDocument();
    });
  }, 15000);

  test('Admin Dashboard tracks two phones signed into the same user account independently', async () => {
    const now = Date.now();
    window.localStorage.setItem(
      'docucore_directory_users',
      JSON.stringify([
        {
          id: 'u_emyric',
          uid: 'u_emyric',
          name: 'Emyric Rosales',
          email: 'emyric.rosales11@gmail.com',
          role: 'user',
          storageUsed: 0,
          storageQuota: 1024 * 1024 * 1024,
          devices: {
            dev_phone_a: {
              deviceId: 'dev_phone_a',
              userUid: 'u_emyric',
              userName: 'Emyric Rosales',
              userEmail: 'emyric.rosales11@gmail.com',
              deviceType: 'Phone',
              os: 'iOS',
              browser: 'Safari',
              deviceLabel: 'iPhone · Safari',
              isOnline: true,
              blocked: false,
              lastSeenAt: now,
              updatedAt: now,
            },
            dev_phone_b: {
              deviceId: 'dev_phone_b',
              userUid: 'u_emyric',
              userName: 'Emyric Rosales',
              userEmail: 'emyric.rosales11@gmail.com',
              deviceType: 'Phone',
              os: 'Android',
              browser: 'Chrome',
              deviceLabel: 'Android Phone · Chrome',
              isOnline: true,
              blocked: false,
              lastSeenAt: now - 5000,
              updatedAt: now - 5000,
            },
          },
        },
      ])
    );
    window.localStorage.setItem('docucore_demo_session', 'admin');
    window.history.pushState({}, '', '/adminfilemanager');

    render(<App />);
    await screen.findByText('System Dashboard', {}, { timeout: 6500 });

    expect(await screen.findByText(/Emyric Rosales's iPhone · Safari/i)).toBeInTheDocument();
    expect(screen.getByText(/Emyric Rosales's Android Phone · Chrome/i)).toBeInTheDocument();
    expect(screen.getByText(/2 open now · 2 mobile\/tablet/i)).toBeInTheDocument();

    // Blocking Phone A leaves Phone B still OPEN
    fireEvent.click(screen.getByRole('button', { name: /Block device iPhone/i }));
    expect(await screen.findByText('BLOCKED')).toBeInTheDocument();
    expect(screen.getByText(/1 open now · 2 mobile\/tablet · 1 blocked/i)).toBeInTheDocument();
  }, 15000);

  test('registers with a 6-digit code and requires a fresh code on every login', async () => {
    window.localStorage.setItem('docucore_demo_session', 'none');
    render(<App />);

    expect(await screen.findByText('Welcome back', {}, { timeout: 6500 })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Create account$/i }));
    expect(
      await screen.findByRole('heading', { name: /^Create account$/i }, { timeout: 6500 })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: 'Nina Cruz' },
    });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'nina@docucore.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm password/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Create Account$/i }));

    expect(await screen.findByText('Verify your email', {}, { timeout: 6500 })).toBeInTheDocument();
    const signupNotice = await screen.findByText(/Demo mode code:/i);
    const signupCode = signupNotice.textContent.match(/(\d{6})/)[1];

    // Wrong code is rejected, correct code completes the signup
    fireEvent.change(screen.getByLabelText(/6-digit verification code/i), {
      target: { value: '000000' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Verify & Create Account/i }));
    expect(await screen.findByText(/Incorrect verification code/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/6-digit verification code/i), {
      target: { value: signupCode },
    });
    fireEvent.click(screen.getByRole('button', { name: /Verify & Create Account/i }));

    expect(await screen.findByText('Creating DocuCore account…')).toBeInTheDocument();
    expect(await screen.findByText('Studio Overview', {}, { timeout: 6500 })).toBeInTheDocument();

    const users = JSON.parse(window.localStorage.getItem('docucore_directory_users') || '[]');
    const account = users.find((u) => u.email === 'nina@docucore.app');
    expect(account).toBeTruthy();
    expect(account.passwordHash).toBeTruthy();
    expect(account.managedPassword).toBeUndefined();

    // Log out, then logging back in must issue and verify a new code
    fireEvent.click(screen.getByRole('button', { name: /Account menu/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Sign out/i }));
    expect(await screen.findByText('Welcome back', {}, { timeout: 6500 })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'nina@docucore.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'secret123' },
    });
    const loginDialog = screen.getByRole('dialog');
    fireEvent.click(within(loginDialog).getByRole('button', { name: /^Sign In$/i }));

    expect(await screen.findByText('Verify your code', {}, { timeout: 6500 })).toBeInTheDocument();
    const loginNotice = await screen.findByText(/Demo mode code:/i);
    const loginCode = loginNotice.textContent.match(/(\d{6})/)[1];

    fireEvent.change(screen.getByLabelText(/6-digit verification code/i), {
      target: { value: loginCode },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Verify Code$/i }));

    expect(await screen.findByText('Signing in to DocuCore…')).toBeInTheDocument();
    expect(await screen.findByText('Studio Overview', {}, { timeout: 6500 })).toBeInTheDocument();
  }, 25000);

  test('resets a password with an alphanumeric code using an email or DocuCore ID', async () => {
    window.localStorage.setItem('docucore_demo_session', 'none');
    window.localStorage.setItem(
      'docucore_directory_users',
      JSON.stringify([
        {
          id: 'u_maria',
          uid: 'u_maria',
          docId: 'DOC-00002',
          name: 'Maria Santos',
          email: 'maria@docucore.app',
          role: 'user',
          managedPassword: 'secret123',
          storageUsed: 0,
          storageQuota: 10 * 1024 * 1024 * 1024,
        },
      ])
    );

    render(<App />);
    await screen.findByText('Welcome back', {}, { timeout: 6500 });

    fireEvent.click(screen.getByRole('button', { name: /Forgot password\?/i }));
    expect(
      await screen.findByRole('heading', { name: /^Forgot password$/i }, { timeout: 6500 })
    ).toBeInTheDocument();

    // Enter the account's DocuCore ID instead of an email address.
    fireEvent.change(screen.getByLabelText(/Email or DocuCore ID/i), {
      target: { value: 'DOC-00002' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send Reset Code/i }));

    expect(
      await screen.findByRole('heading', { name: /^Reset password$/i }, { timeout: 6500 })
    ).toBeInTheDocument();

    const resetNotice = await screen.findByText(/Demo mode code:/i);
    const resetCode = resetNotice.textContent.match(/([A-Za-z0-9]{6})/)[1];
    expect(resetCode).toMatch(/[A-Z]/);
    expect(resetCode).toMatch(/[a-z]/);
    expect(resetCode).toMatch(/\d/);

    const wrongCode = `${resetCode[0].toUpperCase() === 'Z' ? 'Y' : 'Z'}${resetCode.slice(1)}`;
    fireEvent.change(screen.getByLabelText(/Verification code/i), {
      target: { value: wrongCode },
    });
    fireEvent.change(screen.getByLabelText(/^New password$/i), {
      target: { value: 'newsecret123' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm new password$/i), {
      target: { value: 'newsecret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Reset Password$/i }));
    expect(await screen.findByText(/Incorrect verification code/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Verification code/i), {
      target: { value: resetCode },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Reset Password$/i }));

    expect(
      await screen.findByRole('heading', { name: /^Password updated$/i }, { timeout: 6500 })
    ).toBeInTheDocument();

    const users = JSON.parse(window.localStorage.getItem('docucore_directory_users') || '[]');
    const maria = users.find((u) => u.uid === 'u_maria');
    expect(maria.passwordHash).toBeTruthy();
    expect(maria.passwordSalt).toBeTruthy();
    expect(maria.managedPassword).toBeFalsy();

    // The new password can now complete a normal email-OTP sign-in.
    fireEvent.click(screen.getByRole('button', { name: /^Back to Sign In$/i }));
    await screen.findByText('Welcome back', {}, { timeout: 6500 });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'maria@docucore.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'newsecret123' },
    });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Sign In$/i }));

    const loginNotice = await screen.findByText(/Demo mode code:/i);
    const loginCode = loginNotice.textContent.match(/(\d{6})/)[1];
    fireEvent.change(screen.getByLabelText(/6-digit verification code/i), {
      target: { value: loginCode },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Verify Code$/i }));

    expect(await screen.findByText('Studio Overview', {}, { timeout: 6500 })).toBeInTheDocument();
  }, 30000);
});
