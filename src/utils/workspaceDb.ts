import { ActiveProject, GeneratedAsset } from '../types/fashion';

const DB_NAME = 'fashion_flow_workspace_v1';
const DB_VERSION = 1;
const PROJECTS_STORE = 'projects';
const ASSETS_STORE = 'assets';
const PREFS_STORE = 'prefs';

export interface WorkspaceSnapshot {
  projects: ActiveProject[];
  assets: GeneratedAsset[];
  activeProjectId: string | null;
  selectedStyleId: string | null;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
        db.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(ASSETS_STORE)) {
        db.createObjectStore(ASSETS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(PREFS_STORE)) {
        db.createObjectStore(PREFS_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function loadWorkspaceSnapshot(): Promise<WorkspaceSnapshot> {
  if (typeof indexedDB === 'undefined') {
    return { projects: [], assets: [], activeProjectId: null, selectedStyleId: null };
  }
  const db = await openDb();
  const [projects, assets, prefs] = await Promise.all([
    getAllFromStore<ActiveProject>(db, PROJECTS_STORE),
    getAllFromStore<GeneratedAsset>(db, ASSETS_STORE),
    getAllFromStore<{ key: string; value: string | null }>(db, PREFS_STORE),
  ]);

  projects.sort((a, b) => (b.updatedAt || b.uploadedAt).localeCompare(a.updatedAt || a.uploadedAt));
  assets.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const activeProjectId = prefs.find((p) => p.key === 'activeProjectId')?.value ?? null;
  const selectedStyleId = prefs.find((p) => p.key === 'selectedStyleId')?.value ?? null;

  return { projects, assets, activeProjectId, selectedStyleId };
}

export async function persistProject(project: ActiveProject): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, 'readwrite');
    tx.objectStore(PROJECTS_STORE).put({ ...project, updatedAt: new Date().toISOString() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function removeProjectFromDb(projectId: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, 'readwrite');
    tx.objectStore(PROJECTS_STORE).delete(projectId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function persistAsset(asset: GeneratedAsset): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(ASSETS_STORE, 'readwrite');
    tx.objectStore(ASSETS_STORE).put(asset);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function persistAssetsBatch(assets: GeneratedAsset[]): Promise<void> {
  if (typeof indexedDB === 'undefined' || assets.length === 0) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(ASSETS_STORE, 'readwrite');
    const store = tx.objectStore(ASSETS_STORE);
    for (const asset of assets) {
      store.put(asset);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function removeAssetFromDb(assetId: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(ASSETS_STORE, 'readwrite');
    tx.objectStore(ASSETS_STORE).delete(assetId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function removeAssetsForProjectFromDb(projectId: string, projectAssets: GeneratedAsset[]): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(ASSETS_STORE, 'readwrite');
    const store = tx.objectStore(ASSETS_STORE);
    for (const asset of projectAssets) {
      if (asset.projectId === projectId) {
        store.delete(asset.id);
      }
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function persistSelectionPrefs(activeProjectId: string | null, selectedStyleId: string | null): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(PREFS_STORE, 'readwrite');
    const store = tx.objectStore(PREFS_STORE);
    store.put({ key: 'activeProjectId', value: activeProjectId });
    store.put({ key: 'selectedStyleId', value: selectedStyleId });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
