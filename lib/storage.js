import { defaultProfile, normalizeReading, safeStorage, sortReadings, withTimeout } from './model.js';

const DB_NAME = 'presionapp';
const DB_VERSION = 1;
const STORE = 'kv';
const SNAPSHOT_KEY = 'snapshot';
const LS_KEY = 'pa_snapshot';

function openDb() {
    return new Promise((resolve, reject) => {
        if (!globalThis.indexedDB) {
            reject(new Error('indexeddb-unavailable'));
            return;
        }
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('indexeddb-open-failed'));
        request.onblocked = () => reject(new Error('indexeddb-blocked'));
    });
}

function idbGet(db) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const request = tx.objectStore(STORE).get(SNAPSHOT_KEY);
        request.onsuccess = () => resolve(request.result?.value || null);
        request.onerror = () => reject(request.error);
    });
}

function idbSet(db, value) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put({ key: SNAPSHOT_KEY, value });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

function parseSnapshot(raw) {
    if (!raw) return null;
    try {
        const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!data || !Array.isArray(data.readings)) return null;
        return {
            savedAt: data.savedAt || '',
            readings: sortReadings(data.readings.map(normalizeReading).filter(Boolean)),
            profile: { ...defaultProfile(), ...(data.profile || {}) }
        };
    } catch {
        return null;
    }
}

function newer(a, b) {
    if (!a) return b;
    if (!b) return a;
    return String(a.savedAt || '') >= String(b.savedAt || '') ? a : b;
}

export async function loadState() {
    let fromIdb = null;
    try {
        const db = await withTimeout(openDb(), 2500, 'idb-timeout');
        fromIdb = parseSnapshot(await withTimeout(idbGet(db), 2500, 'idb-timeout'));
        db.close();
    } catch {
        fromIdb = null;
    }
    const fromLocal = parseSnapshot(safeStorage.get(LS_KEY));
    const chosen = newer(fromIdb, fromLocal);
    if (!chosen) {
        return { readings: [], profile: defaultProfile(), backend: fromIdb === null && fromLocal === null ? 'empty' : 'fallback' };
    }
    return { ...chosen, backend: chosen === fromIdb ? 'indexeddb' : 'localstorage' };
}

export async function saveState(readings, profile) {
    const snapshot = {
        savedAt: new Date().toISOString(),
        readings: sortReadings((readings || []).map(normalizeReading).filter(Boolean)),
        profile: { ...defaultProfile(), ...(profile || {}) }
    };
    let idbOk = false;
    try {
        const db = await withTimeout(openDb(), 2500, 'idb-timeout');
        await withTimeout(idbSet(db, snapshot), 2500, 'idb-timeout');
        db.close();
        idbOk = true;
    } catch {
        idbOk = false;
    }
    const localOk = safeStorage.set(LS_KEY, JSON.stringify(snapshot));
    if (!idbOk && !localOk) throw new Error('storage-unavailable');
    return { idbOk, localOk, savedAt: snapshot.savedAt };
}

export async function requestPersistentStorage() {
    try {
        if (navigator.storage?.persist) return await navigator.storage.persist();
    } catch {
        return false;
    }
    return false;
}
