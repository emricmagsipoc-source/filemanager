import { DB_CONFIG } from './constants';

const isIDBAvailable = () => typeof indexedDB !== 'undefined';

function openDB() {
  return new Promise((resolve, reject) => {
    if (!isIDBAvailable()) {
      reject(new Error('IndexedDB is not available in this environment.'));
      return;
    }

    const request = indexedDB.open(DB_CONFIG.NAME, DB_CONFIG.VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(DB_CONFIG.STORE)) {
        db.createObjectStore(DB_CONFIG.STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB.'));
  });
}

async function runTransaction(mode, executor) {
  if (!isIDBAvailable()) return null;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_CONFIG.STORE, mode);
    const store = tx.objectStore(DB_CONFIG.STORE);
    let resultValue;

    try {
      const req = executor(store);
      if (req && typeof req === 'object' && 'onsuccess' in req) {
        req.onsuccess = () => {
          resultValue = req.result;
        };
      }
    } catch (err) {
      reject(err);
      return;
    }

    tx.oncomplete = () => {
      db.close();
      resolve(resultValue);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('IndexedDB transaction failed.'));
    };
  });
}

export async function saveFileBlob(id, blob) {
  if (!isIDBAvailable()) return;
  await runTransaction('readwrite', (store) => store.put({ id, blob, size: blob.size || 0 }));
}

export async function getFileBlob(id) {
  if (!isIDBAvailable()) return null;
  const record = await runTransaction('readonly', (store) => store.get(id));
  return record ? record.blob : null;
}

export async function deleteFileBlob(id) {
  if (!isIDBAvailable()) return;
  await runTransaction('readwrite', (store) => store.delete(id));
}

export async function clearAllBlobs() {
  if (!isIDBAvailable()) return;
  await runTransaction('readwrite', (store) => store.clear());
}

export async function getAllBlobsSize() {
  if (!isIDBAvailable()) return 0;
  const records = await runTransaction('readonly', (store) => store.getAll());
  if (!Array.isArray(records)) return 0;
  return records.reduce((total, rec) => total + (rec.size || rec.blob?.size || 0), 0);
}
