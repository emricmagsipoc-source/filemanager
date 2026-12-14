import { fileApi } from './fileApi';
import { folderApi } from './folderApi';
import { apiRequest } from './apiClient';

export function mapWorkspaceFile(file = {}) {
  return {
    ...file,
    id: file.id,
    type: 'file',
    parentId: file.folderId || null,
  };
}

export function mapWorkspaceFolder(folder = {}) {
  return {
    ...folder,
    id: folder.id,
    type: 'folder',
  };
}

export async function fetchWorkspaceItems() {
  const [fileResult, folderResult, trashResult] = await Promise.all([
    fileApi.listFiles(),
    folderApi.listFolders(),
    apiRequest('/trash'),
  ]);
  return [
    ...(folderResult.data?.folders || []).map(mapWorkspaceFolder),
    ...(fileResult.data?.files || []).map(mapWorkspaceFile),
    ...(trashResult.data?.folders || []).map(mapWorkspaceFolder),
    ...(trashResult.data?.files || []).map(mapWorkspaceFile),
  ];
}

export async function uploadWorkspaceFile(file, { name = file.name, folderId = null } = {}) {
  const mimeType = file.type || 'application/octet-stream';
  const uploadResult = await fileApi.getUploadUrl({ name, mimeType, size: file.size });
  const { uploadUrl, storagePath } = uploadResult.data || {};
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': mimeType },
    body: file,
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.message || `File upload failed (${response.status}).`);
  }
  const registered = await fileApi.registerFile({
    name,
    originalName: file.name || name,
    storagePath,
    size: file.size,
    mimeType,
    folderId,
  });
  return mapWorkspaceFile(registered.data?.file || {});
}

export async function replaceWorkspaceFileContent(id, fileOrBlob) {
  const mimeType = fileOrBlob.type || 'application/octet-stream';
  const file = fileOrBlob.name ? fileOrBlob : new File([fileOrBlob], 'replacement', { type: mimeType });
  const uploadResult = await fileApi.getReplacementUploadUrl(id, {
    name: file.name,
    mimeType,
    size: file.size,
  });
  const response = await fetch(uploadResult.data.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': mimeType },
    body: fileOrBlob,
  });
  if (!response.ok) throw new Error(`File upload failed (${response.status}).`);
  const updated = await fileApi.updateContent(id, {
    storagePath: uploadResult.data.storagePath,
    size: fileOrBlob.size,
    mimeType,
  });
  return mapWorkspaceFile(updated.data?.file || {});
}
