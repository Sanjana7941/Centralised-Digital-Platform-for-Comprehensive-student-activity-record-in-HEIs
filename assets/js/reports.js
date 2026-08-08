/**
 * Reports & Data Export / Backup-Restore Module (CampusPulse)
 */
const ReportsModule = (() => {
    let currentUser = null;

    const STORES = ['users', 'departments', 'activities', 'certificates', 'auditLogs', 'notifications', 'feed', 'clubs', 'events', 'eventRegistrations', 'announcements', 'jobs', 'applications'];

    const init = async () => {
        currentUser = Auth.requireAuth(['HOD', 'Placement Officer', 'Administrator', 'Faculty']);
        if (!currentUser) return;

        setupExportButtons();
    };

    const setupExportButtons = () => {
        const csvBtn = document.getElementById('export-csv-btn');
        const jsonBtn = document.getElementById('export-json-btn');
        const printBtn = document.getElementById('export-print-btn');
        const backupBtn = document.getElementById('backup-btn');
        const restoreInput = document.getElementById('restore-file-input');

        if (csvBtn) csvBtn.addEventListener('click', exportCSV);
        if (jsonBtn) jsonBtn.addEventListener('click', exportJSON);
        if (printBtn) printBtn.addEventListener('click', () => window.print());
        if (backupBtn) backupBtn.addEventListener('click', downloadBackup);
        if (restoreInput) restoreInput.addEventListener('change', restoreBackup);
    };

    const exportCSV = async () => {
        const activities = await StorageEngine.getAll('activities');
        Utils.exportToCSV('campuspulse_activities_report.csv', activities);
        Notifications.success('Activities report exported to CSV!');
    };

    const exportJSON = async () => {
        const activities = await StorageEngine.getAll('activities');
        const users = await StorageEngine.getAll('users');
        Utils.exportToJSON('campuspulse_database_dump.json', { users, activities });
        Notifications.success('Database dump exported to JSON!');
    };

    /* ===== Full Backup / Restore ===== */
    const downloadBackup = async () => {
        try {
            const stores = {};
            for (const storeName of STORES) {
                stores[storeName] = await StorageEngine.getAll(storeName);
            }
            const backup = {
                app: 'CampusPulse',
                version: 1,
                exportedAt: new Date().toISOString(),
                exportedBy: currentUser ? currentUser.email : 'unknown',
                stores
            };
            Utils.exportToJSON(`campuspulse_backup_${new Date().toISOString().slice(0, 10)}.json`, backup);

            if (typeof AuditService !== 'undefined' && currentUser) {
                await AuditService.record({
                    action: 'BACKUP_CREATED',
                    actor: currentUser.id,
                    actorName: currentUser.name,
                    actorRole: currentUser.role,
                    detail: 'Downloaded full database backup'
                });
            }
            Notifications.success('Full backup downloaded.');
        } catch (err) {
            Notifications.danger('Backup failed: ' + (err && err.message ? err.message : err));
        }
    };

    const restoreBackup = async (e) => {
        const input = e.target;
        const file = input.files && input.files[0];
        if (!file) return;

        if (typeof FileReader === 'undefined') {
            Notifications.danger('File restore is not supported in this environment.');
            input.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = async () => {
            try {
                const backup = JSON.parse(reader.result);
                if (!backup || !backup.stores || typeof backup.stores !== 'object') {
                    Notifications.danger('Invalid backup file format.');
                    input.value = '';
                    return;
                }
                if (backup.app && backup.app !== 'CampusPulse') {
                    Notifications.warning('Backup was created by a different app version. Restoring anyway.');
                }

                for (const storeName of STORES) {
                    if (Array.isArray(backup.stores[storeName])) {
                        await StorageEngine.clearStore(storeName);
                        await StorageEngine.bulkSave(storeName, backup.stores[storeName]);
                    }
                }

                if (typeof AuditService !== 'undefined' && currentUser) {
                    await AuditService.record({
                        action: 'BACKUP_RESTORED',
                        actor: currentUser.id,
                        actorName: currentUser.name,
                        actorRole: currentUser.role,
                        detail: 'Restored database from backup file'
                    });
                }

                const statusEl = document.getElementById('restore-status');
                if (statusEl) statusEl.textContent = `Restore complete at ${new Date().toLocaleTimeString()}. Data has been reloaded from the backup.`;

                Notifications.success('Database restored from backup.');
                setTimeout(() => window.location.reload(), 1200);
            } catch (err) {
                Notifications.danger('Restore failed: ' + (err && err.message ? err.message : err));
            }
            input.value = '';
        };
        reader.onerror = () => Notifications.danger('Could not read the selected file.');
        reader.readAsText(file);
    };

    return {
        init,
        exportCSV,
        exportJSON,
        downloadBackup,
        restoreBackup
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('reports.html')) {
        ReportsModule.init();
    }
});
