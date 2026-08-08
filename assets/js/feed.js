/**
 * FeedService - CampusPulse activity feed
 * Records campus-wide events (submissions, approvals, badges, registrations)
 * and broadcasts them through the Core event bus.
 */
const FeedService = (() => {
    const add = async ({ type, message, icon, actorName, actorRole, actorId, meta }) => {
        try {
            const entry = {
                id: 'feed_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
                type,
                message,
                icon: icon || '📌',
                actorName: actorName || '',
                actorRole: actorRole || '',
                actorId: actorId || '',
                meta: meta || null,
                createdAt: Date.now()
            };
            await StorageEngine.save('feed', entry);
            Core.bus.emit('feed', entry);
            return entry;
        } catch (e) {
            console.warn('Feed record failed:', e);
            return null;
        }
    };

    const getAll = async () => {
        const items = await StorageEngine.getAll('feed');
        return items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    };

    const getLatest = async (n = 10) => (await getAll()).slice(0, n);

    const renderFeed = (container, items) => {
        if (!container) return;
        if (!items.length) {
            container.innerHTML = '<p class="text-muted" style="font-size:0.85rem; padding:1rem 0;">No activity yet. New submissions, approvals and registrations will appear here.</p>';
            return;
        }
        container.innerHTML = items.map(f => `
            <div class="feed-item">
                <div class="feed-item-icon">${Utils.escapeHtml(f.icon || '📌')}</div>
                <div class="feed-item-body">
                    <div class="feed-item-text">${Utils.escapeHtml(f.message)}</div>
                    <div class="feed-item-meta">${Utils.escapeHtml(f.actorName || 'Campus')} · ${Utils.timeAgo(f.createdAt)}</div>
                </div>
            </div>
        `).join('');
    };

    return { add, getAll, getLatest, renderFeed };
})();
