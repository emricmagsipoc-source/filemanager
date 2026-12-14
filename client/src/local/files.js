// Local-only binary helpers for DocuCore.
// Files are stored in IndexedDB. Small files can also be embedded as data URLs,
// and medium files are split into base64 chunks that live with the item metadata.

export const LOCAL_INLINE_LIMIT = 650 * 1024; // ~650 KB fits comfortably in localStorage-backed metadata
export const LOCAL_CHUNK_RAW_BYTES = 450 * 1024; // ~600 KB base64 per chunk
export const LOCAL_DEVICE_ONLY_LIMIT = 20 * 1024 * 1024; // >20 MB stays in IndexedDB on this device

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to encode file.'));
    reader.readAsDataURL(blob);
  });
}

export function base64ToUint8Array(base64) {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function dataUrlToBlob(dataUrl) {
  const str = String(dataUrl || '');
  const commaIdx = str.indexOf(',');
  if (commaIdx === -1) return null;
  const header = str.slice(0, commaIdx);
  const base64 = str.slice(commaIdx + 1);
  const mimeMatch = /data:([^;]+)/i.exec(header);
  const mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  return new Blob([base64ToUint8Array(base64)], { type: mimeType });
}

export async function fileToBase64Chunks(blob, chunkSize = LOCAL_CHUNK_RAW_BYTES) {
  const total = blob.size || 0;
  const chunks = [];
  for (let offset = 0; offset < total; offset += chunkSize) {
    const slice = blob.slice(offset, Math.min(offset + chunkSize, total));
    const dataUrl = await blobToDataUrl(slice);
    const commaIdx = dataUrl.indexOf(',');
    chunks.push(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl);
  }
  return chunks;
}

export function base64ChunksToBlob(chunks, mimeType = 'application/octet-stream') {
  if (!Array.isArray(chunks) || chunks.length === 0) return null;
  const arrays = chunks.map((b64) => base64ToUint8Array(b64));
  return new Blob(arrays, { type: mimeType || 'application/octet-stream' });
}

// Encodes a file for the local vault. The returned storageMode tells the UI how
// the binary is persisted so it can be restored on this device.
export async function encodeFileForLocalStorage(uid, fileOrBlob, filename) {
  if (fileOrBlob.size > LOCAL_DEVICE_ONLY_LIMIT) {
    return {
      inlineDataUrl: '',
      chunks: null,
      chunkCount: 0,
      storageMode: 'local-device-only',
    };
  }

  if (fileOrBlob.size <= LOCAL_INLINE_LIMIT) {
    const inlineDataUrl = await blobToDataUrl(fileOrBlob);
    return {
      inlineDataUrl,
      chunks: null,
      chunkCount: 0,
      storageMode: 'local-inline',
    };
  }

  const chunks = await fileToBase64Chunks(fileOrBlob);
  return {
    inlineDataUrl: '',
    chunks,
    chunkCount: chunks.length,
    storageMode: 'local-chunked',
  };
}

export async function resolveFileBlobForDownload(
  item,
  { getLocalBlob = null, saveLocalBlob = null } = {}
) {
  if (!item) return null;

  // 1. Fast IndexedDB cache check
  if (typeof getLocalBlob === 'function') {
    const cached = await getLocalBlob(item.id).catch(() => null);
    if (cached) return cached;
  }

  // 2. Inline data URL kept with the item metadata
  if (item.inlineDataUrl) {
    const inlineBlob = dataUrlToBlob(item.inlineDataUrl);
    if (inlineBlob) {
      if (typeof saveLocalBlob === 'function') {
        await saveLocalBlob(item.id, inlineBlob).catch(() => {});
      }
      return inlineBlob;
    }
  }

  // 3. Base64 chunks stored with the item metadata
  if (Array.isArray(item.chunks) && item.chunks.length > 0) {
    const chunkedBlob = base64ChunksToBlob(item.chunks, item.mimeType);
    if (chunkedBlob) {
      if (typeof saveLocalBlob === 'function') {
        await saveLocalBlob(item.id, chunkedBlob).catch(() => {});
      }
      return chunkedBlob;
    }
  }

  return null;
}
