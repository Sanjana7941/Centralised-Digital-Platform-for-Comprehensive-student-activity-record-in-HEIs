/**
 * CampusModule - Campus Life (clubs, events, announcements)
 */
const CampusModule = (() => {
    let currentUser = null;
    let clubs = [];
    let events = [];
    let announcements = [];
    let myRegistrations = new Set();

    const init = async () => {
        currentUser = Auth.requireAuth();
        if (!currentUser) return;

        await loadData();
        renderAll();
    };

    const loadData = async () => {
        clubs = await StorageEngine.getAll('clubs');
        events = await StorageEngine.getAll('events');
        announcements = await StorageEngine.getAll('announcements');
        announcements.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

        const regs = await StorageEngine.getAll('eventRegistrations');
        myRegistrations = new Set(regs.filter(r => r.studentId === currentUser.id).map(r => r.eventId));
    };

    const switchTab = (tab) => {
        ['clubs', 'events', 'announcements'].forEach(t => {
            const btn = document.getElementById('tab-' + t);
            if (btn) btn.classList.toggle('active', t === tab);
            const view = document.getElementById('campus-view-' + t);
            if (view) view.style.display = t === tab ? '' : 'none';
        });
    };

    // ---- Clubs ---------------------------------------------------------------
    const renderAll = () => {
        renderClubs();
        renderEvents();
        renderAnnouncements();
    };

    const renderClubs = () => {
        const grid = document.getElementById('cm-clubs-grid');
        const isStudent = currentUser.role === 'Student';
        const myClubs = currentUser.clubIds || [];

        document.getElementById('cm-club-count').textContent = clubs.length;
        document.getElementById('cm-member-count').textContent =
            clubs.reduce((a, c) => a + (c.memberCount || 0), 0);

        if (!clubs.length) {
            grid.innerHTML = '<p class="text-muted">No clubs yet.</p>';
            return;
        }

        grid.innerHTML = clubs.map(c => {
            const joined = myClubs.includes(c.id);
            return `
                <div class="card hover-lift" style="margin-bottom:0; display:flex; flex-direction:column; gap:0.75rem;">
                    <div style="display:flex; align-items:center; gap:0.75rem;">
                        <div class="stat-icon" style="background:${Utils.escapeHtml(c.color || 'var(--primary)')}22; color:${Utils.escapeHtml(c.color || 'var(--primary)')};">🎭</div>
                        <div>
                            <h3 style="font-size:1.05rem; margin:0;">${Utils.escapeHtml(c.name)}</h3>
                            <div class="text-muted" style="font-size:0.75rem;">${Utils.escapeHtml(c.category)} · ${Utils.escapeHtml(c.leadName)} leads</div>
                        </div>
                    </div>
                    <p class="text-muted" style="font-size:0.85rem; flex:1;">${Utils.escapeHtml(c.description)}</p>
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span class="badge badge-info">👥 ${c.memberCount || 0} members</span>
                        ${isStudent ? `
                            <button class="btn btn-sm ${joined ? 'btn-outline' : 'btn-primary'}" onclick="CampusModule.toggleClub('${c.id}')">
                                ${joined ? 'Leave' : 'Join'}
                            </button>` : ''}
                    </div>
                </div>`;
        }).join('');
    };

    const toggleClub = async (clubId) => {
        const club = clubs.find(c => c.id === clubId);
        if (!club) return;
        const myClubs = currentUser.clubIds || [];
        const idx = myClubs.indexOf(clubId);
        const joined = idx >= 0;

        if (joined) {
            myClubs.splice(idx, 1);
            club.memberCount = Math.max(0, (club.memberCount || 0) - 1);
        } else {
            myClubs.push(clubId);
            club.memberCount = (club.memberCount || 0) + 1;
        }
        currentUser.clubIds = myClubs;

        await StorageEngine.save('users', currentUser);
        Auth.setCurrentUser(currentUser);
        await StorageEngine.save('clubs', club);
        await FeedService.add({
            type: joined ? 'club_left' : 'club_joined',
            message: `${currentUser.name} ${joined ? 'left' : 'joined'} ${club.name}`,
            icon: joined ? '👋' : '🤝',
            actorName: currentUser.name,
            actorRole: currentUser.role,
            actorId: currentUser.id
        });
        renderClubs();
        Notifications.success(joined ? `Left ${club.name}.` : `Welcome to ${club.name}!`);
    };

    // ---- Events ----------------------------------------------------------------
    const renderEvents = () => {
        const grid = document.getElementById('cm-events-grid');
        const isStudent = currentUser.role === 'Student';

        if (!events.length) {
            grid.innerHTML = '<p class="text-muted">No events scheduled yet.</p>';
            return;
        }

        events.sort((a, b) => new Date(a.date) - new Date(b.date));
        grid.innerHTML = events.map(e => {
            const registered = myRegistrations.has(e.id);
            const full = (e.registrations || 0) >= (e.capacity || 9999);
            const statusBadge = e.status === 'Closed' ? 'badge-danger' : (full ? 'badge-warning' : 'badge-approved');
            const statusText = e.status === 'Closed' ? 'Closed' : (full ? 'Full' : 'Open');
            return `
                <div class="card hover-lift" style="margin-bottom:0; display:flex; flex-direction:column; gap:0.75rem;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                        <h3 style="font-size:1.05rem; margin:0;">${Utils.escapeHtml(e.title)}</h3>
                        <span class="badge ${statusBadge}">${statusText}</span>
                    </div>
                    <div class="text-muted" style="font-size:0.8rem;">
                        <div>📅 ${Utils.escapeHtml(e.date)} · 📍 ${Utils.escapeHtml(e.venue)}</div>
                        <div>🏷 ${Utils.escapeHtml(e.clubName || 'Campus')} · 👤 ${Utils.escapeHtml(e.organizer || 'Organizer')}</div>
                    </div>
                    <p class="text-muted" style="font-size:0.85rem; flex:1;">${Utils.escapeHtml(e.description)}</p>
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span class="badge badge-info">${e.registrations || 0} / ${e.capacity || '∞'} registered</span>
                        ${isStudent && e.status === 'Open' && !full ? `
                            <button class="btn btn-sm ${registered ? 'btn-outline' : 'btn-primary'}" onclick="CampusModule.toggleRegistration('${e.id}')">
                                ${registered ? 'Cancel Registration' : 'Register'}
                            </button>` : ''}
                    </div>
                </div>`;
        }).join('');
    };

    const toggleRegistration = async (eventId) => {
        const evt = events.find(e => e.id === eventId);
        if (!evt) return;
        const isRegistered = myRegistrations.has(eventId);

        if (isRegistered) {
            const regs = await StorageEngine.getAll('eventRegistrations');
            const mine = regs.find(r => r.eventId === eventId && r.studentId === currentUser.id);
            if (mine) await StorageEngine.deleteById('eventRegistrations', mine.id);
            myRegistrations.delete(eventId);
            evt.registrations = Math.max(0, (evt.registrations || 0) - 1);
            Notifications.success(`Registration cancelled for ${evt.title}.`);
        } else {
            const reg = {
                id: 'reg_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
                eventId,
                studentId: currentUser.id,
                studentName: currentUser.name,
                registerNo: currentUser.registerNo || '',
                createdAt: Date.now()
            };
            await StorageEngine.save('eventRegistrations', reg);
            myRegistrations.add(eventId);
            evt.registrations = (evt.registrations || 0) + 1;
            await FeedService.add({
                type: 'event_registered',
                message: `${currentUser.name} registered for ${evt.title}`,
                icon: '📅',
                actorName: currentUser.name,
                actorRole: currentUser.role,
                actorId: currentUser.id,
                meta: { eventId }
            });
            await NotificationCenter.create({
                userId: currentUser.id,
                type: 'success',
                title: 'Event Registration',
                message: `You are registered for ${evt.title} on ${Utils.fmtDate(evt.date)}.`
            });
            Notifications.success(`Registered for ${evt.title}!`);
        }
        await StorageEngine.save('events', evt);
        renderEvents();
    };

    // ---- Announcements --------------------------------------------------------
    const renderAnnouncements = () => {
        const list = document.getElementById('cm-announcements-list');
        if (!list) return;

        renderAnnouncementComposer();

        if (!announcements.length) {
            list.innerHTML = '<p class="text-muted">No announcements yet.</p>';
            return;
        }
        list.innerHTML = announcements.map(a => `
            <div class="card" style="margin-bottom:1rem;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
                    <h3 style="font-size:1rem; margin:0;">📢 ${Utils.escapeHtml(a.title)}</h3>
                    <div style="display:flex; gap:0.4rem; align-items:center;">
                        <span class="badge badge-info">${Utils.escapeHtml(a.audience || 'All')}</span>
                        ${canPostAnnouncements() ? `<button class="btn btn-sm btn-danger" onclick="CampusModule.deleteAnnouncement('${a.id}')">Delete</button>` : ''}
                    </div>
                </div>
                <p style="font-size:0.9rem;">${Utils.escapeHtml(a.message)}</p>
                <div class="text-muted" style="font-size:0.78rem;">— ${Utils.escapeHtml(a.author)} (${Utils.escapeHtml(a.role || '')}) · ${Utils.timeAgo(a.createdAt)}</div>
            </div>
        `).join('');
    };

    const canPostAnnouncements = () => ['HOD', 'Administrator', 'Placement Officer', 'Faculty'].includes(currentUser.role);

    const renderAnnouncementComposer = () => {
        const container = document.getElementById('cm-announcement-composer');
        if (!container) return;

        if (!canPostAnnouncements()) {
            container.innerHTML = '';
            return;
        }

        container.innerHTML = `
            <div class="card" style="margin-bottom:1rem; padding:1rem;">
                <div class="card-header" style="padding:0; margin-bottom:0.75rem;">
                    <span class="card-title">Post an Announcement</span>
                </div>
                <div style="display:grid; grid-template-columns:2fr 1fr; gap:0.75rem; margin-bottom:0.75rem;">
                    <div class="form-group">
                        <input type="text" id="ann-title" class="form-control" placeholder="Announcement title...">
                    </div>
                    <div class="form-group">
                        <select id="ann-audience" class="form-control">
                            <option value="All">Audience: Everyone</option>
                            <option value="Students">Students</option>
                            <option value="Faculty">Faculty</option>
                            <option value="Placement">Placement Cell</option>
                        </select>
                    </div>
                </div>
                <div class="form-group" style="margin-bottom:0.75rem;">
                    <textarea id="ann-message" class="form-control" rows="2" placeholder="Write the announcement message..."></textarea>
                </div>
                <button class="btn btn-primary btn-sm" onclick="CampusModule.postAnnouncement()">📢 Publish Announcement</button>
            </div>
        `;
    };

    const postAnnouncement = async () => {
        const title = document.getElementById('ann-title').value.trim();
        const message = document.getElementById('ann-message').value.trim();
        const audience = document.getElementById('ann-audience').value;

        if (!title || !message) {
            Notifications.warning('Please provide both a title and a message.');
            return;
        }

        const announcement = {
            id: 'ann_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
            title,
            message,
            audience,
            author: currentUser.name,
            role: currentUser.role,
            createdAt: Date.now()
        };

        await StorageEngine.save('announcements', announcement);
        announcements.unshift(announcement);

        await FeedService.add({
            type: 'announcement',
            message: `📢 ${title}`,
            icon: '📢',
            actorName: currentUser.name,
            actorRole: currentUser.role,
            actorId: currentUser.id
        });

        if (typeof AuditService !== 'undefined') {
            await AuditService.record({
                action: 'ANNOUNCEMENT_POSTED',
                actor: currentUser.id,
                actorName: currentUser.name,
                actorRole: currentUser.role,
                detail: `Announcement: ${title}`
            });
        }

        const users = await StorageEngine.getAll('users');
        const targets = users.filter(u => audience === 'All' || (audience === 'Students' && u.role === 'Student') || (audience === 'Faculty' && ['Faculty', 'HOD'].includes(u.role)) || (audience === 'Placement' && u.role === 'Placement Officer'));
        for (const t of targets) {
            await NotificationCenter.create({
                userId: t.id,
                type: 'info',
                title: title,
                message: message.slice(0, 120)
            });
        }

        renderAnnouncements();
        Notifications.success('Announcement published to the campus feed.');
    };

    const deleteAnnouncement = async (id) => {
        if (!confirm('Delete this announcement?')) return;
        await StorageEngine.deleteById('announcements', id);
        announcements = announcements.filter(a => a.id !== id);
        if (typeof AuditService !== 'undefined') {
            await AuditService.record({
                action: 'ANNOUNCEMENT_DELETED',
                actor: currentUser.id,
                actorName: currentUser.name,
                actorRole: currentUser.role,
                detail: `Deleted announcement: ${id}`
            });
        }
        renderAnnouncements();
        Notifications.success('Announcement deleted.');
    };

    return { init, switchTab, toggleClub, toggleRegistration, postAnnouncement, deleteAnnouncement };
})();

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('campus.html')) {
        CampusModule.init();
    }
});
