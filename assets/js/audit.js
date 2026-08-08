/**
 * AuditService - CampusPulse audit trail recorder
 * Persists every significant action to the auditLogs store.
 */
const AuditService = (() => {
    const record = async ({ action, actor, actorName, actorRole, detail }) => {
        try {
            const entry = {
                id: 'al_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
                action,
                actor: actor || (Auth.getCurrentUser() && Auth.getCurrentUser().email) || 'guest',
                actorName: actorName || (Auth.getCurrentUser() && Auth.getCurrentUser().name) || '',
                actorRole: actorRole || (Auth.getCurrentUser() && Auth.getCurrentUser().role) || '',
                detail: detail || '',
                createdAt: Date.now()
            };
            await StorageEngine.save('auditLogs', entry);
            Core.bus.emit('audit', entry);
            return entry;
        } catch (e) {
            console.warn('Audit record failed:', e);
            return null;
        }
    };

    const getAll = async () => {
        const logs = await StorageEngine.getAll('auditLogs');
        return logs.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    };

    return { record, getAll };
})();
