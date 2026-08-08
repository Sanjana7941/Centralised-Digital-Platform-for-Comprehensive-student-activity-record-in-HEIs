/**
 * Notification Center - Persistent In-App Inbox & Unread Badge
 */
const NotificationCenter = (() => {
    const init = async () => {
        const user = Auth.getCurrentUser();
        if (!user || !document.getElementById('notification-bell')) return;

        document.addEventListener('click', (e) => {
            const dropdown = document.getElementById('notification-dropdown');
            if (dropdown && !e.target.closest('.notification-wrapper')) {
                dropdown.classList.remove('active');
            }
        });

        await renderBadge();
        await renderList();
    };

    const create = async ({ userId, title, message, type = 'info' }) => {
        if (!userId) return null;
        const notif = {
            id: undefined,
            userId,
            title,
            message,
            type,
            read: false,
            createdAt: Date.now()
        };
        await StorageEngine.save('notifications', notif);
        await renderBadge();
        return notif;
    };

    const getForUser = async (userId) => {
        const all = await StorageEngine.getAll('notifications');
        return all
            .filter(n => n.userId === userId)
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    };

    const unreadCount = async (userId) => {
        const items = await getForUser(userId);
        return items.filter(n => !n.read).length;
    };

    const renderBadge = async () => {
        const user = Auth.getCurrentUser();
        const badgeEl = document.getElementById('notification-count');
        if (!user || !badgeEl) return;

        const count = await unreadCount(user.id);
        badgeEl.textContent = count > 99 ? '99+' : count;
        badgeEl.style.display = count > 0 ? 'flex' : 'none';
    };

    const renderList = async () => {
        const listEl = document.getElementById('notification-list');
        if (!listEl) return;

        const user = Auth.getCurrentUser();
        if (!user) return;

        const items = await getForUser(user.id);

        if (items.length === 0) {
            listEl.innerHTML = `<div class="notification-empty">You're all caught up — no notifications yet.</div>`;
            return;
        }

        listEl.innerHTML = items.map(n => `
            <div class="notification-item ${n.read ? '' : 'unread'}" onclick="NotificationCenter.markRead('${n.id}', this)">
                <div class="notification-dot ${n.type}"></div>
                <div style="flex:1; min-width:0;">
                    <div class="notification-item-title">${Utils.escapeHtml(n.title || 'Notification')}</div>
                    <div class="notification-item-msg">${Utils.escapeHtml(n.message || '')}</div>
                    <div class="notification-item-time">${Utils.formatDate(new Date(n.createdAt).toISOString())}</div>
                </div>
            </div>
        `).join('');
    };

    const markRead = async (id, el) => {
        const items = await StorageEngine.getAll('notifications');
        const notif = items.find(n => n.id === id);
        if (notif && !notif.read) {
            notif.read = true;
            await StorageEngine.save('notifications', notif);
            if (el) el.classList.remove('unread');
            await renderBadge();
        }
    };

    const markAllRead = async () => {
        const user = Auth.getCurrentUser();
        if (!user) return;
        const items = await getForUser(user.id);
        for (const n of items) {
            if (!n.read) {
                n.read = true;
                await StorageEngine.save('notifications', n);
            }
        }
        await renderBadge();
        await renderList();
        Notifications.success('All notifications marked as read.');
    };

    const clearAll = async () => {
        const user = Auth.getCurrentUser();
        if (!user) return;
        if (!confirm('Clear all notifications?')) return;
        const items = await getForUser(user.id);
        for (const n of items) {
            await StorageEngine.deleteById('notifications', n.id);
        }
        await renderBadge();
        await renderList();
        Notifications.success('Notifications cleared.');
    };

    const toggleDropdown = (event) => {
        if (event) event.stopPropagation();
        const dropdown = document.getElementById('notification-dropdown');
        if (dropdown) dropdown.classList.toggle('active');
    };

    return {
        init,
        create,
        getForUser,
        unreadCount,
        renderBadge,
        renderList,
        markRead,
        markAllRead,
        clearAll,
        toggleDropdown
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/')) return;
    NotificationCenter.init();
});
