/**
 * Storage Engine - IndexedDB & LocalStorage Hybrid Database Manager
 * (CampusPulse data layer)
 */
const StorageEngine = (() => {
    const DB_NAME = 'CampusPulse_DB';
    const DB_VERSION = 3;
    let dbInstance = null;

    // Database Initialization
    const initDB = () => {
        return new Promise((resolve, reject) => {
            if (dbInstance) return resolve(dbInstance);
            if (typeof indexedDB === 'undefined') return resolve(null); // Fallback to LocalStorage

            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // Object Stores
                if (!db.objectStoreNames.contains('users')) {
                    const userStore = db.createObjectStore('users', { keyPath: 'id' });
                    userStore.createIndex('role', 'role', { unique: false });
                    userStore.createIndex('email', 'email', { unique: true });
                    userStore.createIndex('registerNo', 'registerNo', { unique: false });
                }

                if (!db.objectStoreNames.contains('activities')) {
                    const activityStore = db.createObjectStore('activities', { keyPath: 'id' });
                    activityStore.createIndex('studentId', 'studentId', { unique: false });
                    activityStore.createIndex('category', 'category', { unique: false });
                    activityStore.createIndex('status', 'status', { unique: false });
                    activityStore.createIndex('department', 'department', { unique: false });
                }

                if (!db.objectStoreNames.contains('certificates')) {
                    db.createObjectStore('certificates', { keyPath: 'id' });
                }

                if (!db.objectStoreNames.contains('departments')) {
                    db.createObjectStore('departments', { keyPath: 'id' });
                }

                if (!db.objectStoreNames.contains('auditLogs')) {
                    db.createObjectStore('auditLogs', { keyPath: 'id', autoIncrement: true });
                }

                if (!db.objectStoreNames.contains('notifications')) {
                    const notifStore = db.createObjectStore('notifications', { keyPath: 'id' });
                    notifStore.createIndex('userId', 'userId', { unique: false });
                    notifStore.createIndex('read', 'read', { unique: false });
                }

                // CampusPulse v3 stores
                if (!db.objectStoreNames.contains('feed')) {
                    const feedStore = db.createObjectStore('feed', { keyPath: 'id' });
                    feedStore.createIndex('createdAt', 'createdAt', { unique: false });
                }

                if (!db.objectStoreNames.contains('clubs')) {
                    db.createObjectStore('clubs', { keyPath: 'id' });
                }

                if (!db.objectStoreNames.contains('events')) {
                    const eventStore = db.createObjectStore('events', { keyPath: 'id' });
                    eventStore.createIndex('status', 'status', { unique: false });
                }

                if (!db.objectStoreNames.contains('eventRegistrations')) {
                    const regStore = db.createObjectStore('eventRegistrations', { keyPath: 'id' });
                    regStore.createIndex('eventId', 'eventId', { unique: false });
                    regStore.createIndex('studentId', 'studentId', { unique: false });
                }

                if (!db.objectStoreNames.contains('announcements')) {
                    db.createObjectStore('announcements', { keyPath: 'id' });
                }

                if (!db.objectStoreNames.contains('jobs')) {
                    const jobStore = db.createObjectStore('jobs', { keyPath: 'id' });
                    jobStore.createIndex('status', 'status', { unique: false });
                }

                if (!db.objectStoreNames.contains('applications')) {
                    const appStore = db.createObjectStore('applications', { keyPath: 'id' });
                    appStore.createIndex('jobId', 'jobId', { unique: false });
                    appStore.createIndex('studentId', 'studentId', { unique: false });
                }
            };

            request.onsuccess = (event) => {
                dbInstance = event.target.result;
                resolve(dbInstance);
            };

            request.onerror = (event) => {
                console.warn('IndexedDB failed to open, falling back to LocalStorage', event.target.error);
                resolve(null); // Will fallback to LocalStorage
            };
        });
    };

    // Generic CRUD Operations
    const getAll = async (storeName) => {
        const db = await initDB();
        if (db) {
            return new Promise((resolve, reject) => {
                const tx = db.transaction(storeName, 'readonly');
                const store = tx.objectStore(storeName);
                const req = store.getAll();
                req.onsuccess = () => resolve(req.result || []);
                req.onerror = () => reject(req.error);
            });
        } else {
            const raw = localStorage.getItem(`cp_${storeName}`);
            return raw ? JSON.parse(raw) : [];
        }
    };

    const getById = async (storeName, id) => {
        const items = await getAll(storeName);
        return items.find(item => item.id === id || item.id === String(id)) || null;
    };

    const save = async (storeName, item) => {
        if (!item.id) item.id = 'ID_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        const db = await initDB();

        if (db) {
            return new Promise((resolve, reject) => {
                const tx = db.transaction(storeName, 'readwrite');
                const store = tx.objectStore(storeName);
                const req = store.put(item);
                req.onsuccess = () => resolve(item);
                req.onerror = () => reject(req.error);
            });
        } else {
            const items = await getAll(storeName);
            const index = items.findIndex(i => i.id === item.id);
            if (index >= 0) items[index] = item;
            else items.push(item);
            localStorage.setItem(`cp_${storeName}`, JSON.stringify(items));
            return item;
        }
    };

    const deleteById = async (storeName, id) => {
        const db = await initDB();
        if (db) {
            return new Promise((resolve, reject) => {
                const tx = db.transaction(storeName, 'readwrite');
                const store = tx.objectStore(storeName);
                const req = store.delete(id);
                req.onsuccess = () => resolve(true);
                req.onerror = () => reject(req.error);
            });
        } else {
            let items = await getAll(storeName);
            items = items.filter(i => i.id !== id);
            localStorage.setItem(`cp_${storeName}`, JSON.stringify(items));
            return true;
        }
    };

    const bulkSave = async (storeName, itemList) => {
        for (const item of itemList) {
            await save(storeName, item);
        }
        return true;
    };

    const clearStore = async (storeName) => {
        const db = await initDB();
        if (db) {
            return new Promise((resolve) => {
                const tx = db.transaction(storeName, 'readwrite');
                tx.objectStore(storeName).clear();
                tx.oncomplete = () => resolve(true);
            });
        } else {
            localStorage.removeItem(`cp_${storeName}`);
            return true;
        }
    };

    // Alias: upsert (same as save)
    const put = async (storeName, item) => save(storeName, item);

    // Alias: remove by id (same as deleteById)
    const remove = async (storeName, id) => deleteById(storeName, id);

    // Filter records by an index field/value pair (works for both IndexedDB & localStorage fallback)
    const getByIndex = async (storeName, field, value) => {
        const items = await getAll(storeName);
        return items.filter(i => i[field] === value || i[field] === String(value));
    };

    return {
        initDB,
        getAll,
        getById,
        save,
        put,
        deleteById,
        remove,
        getByIndex,
        bulkSave,
        clearStore
    };
})();
