/**
 * Faculty Verification Hub Module
 */
const FacultyModule = (() => {
    let currentUser = null;
    let pendingActivities = [];
    let queuePage = 1;
    const PER_PAGE = 8;

    const init = async () => {
        currentUser = Auth.requireAuth(['Faculty', 'HOD', 'Administrator']);
        if (!currentUser) return;

        updateProfileUI();
        await loadQueue();
        setupFilters();
    };

    const updateProfileUI = () => {
        document.querySelectorAll('.faculty-name').forEach(el => el.textContent = currentUser.name);
        document.querySelectorAll('.faculty-dept').forEach(el => el.textContent = currentUser.department || 'All Departments');
    };

    const loadQueue = async () => {
        const all = await StorageEngine.getAll('activities');
        const scoped = currentUser.role === 'Faculty'
            ? all.filter(a => a.department === currentUser.department)
            : all;
        pendingActivities = scoped.filter(a => a.status === 'Pending');

        renderQueueTable(pendingActivities);
        renderMetrics(all, scoped);
    };

    const renderMetrics = (allActivities, scopedActivities) => {
        const pendingCount = pendingActivities.length;
        const approvedCount = scopedActivities.filter(a => a.status === 'Approved').length;
        const rejectedCount = scopedActivities.filter(a => a.status === 'Rejected').length;

        const pendingEl = document.getElementById('faculty-pending-count');
        const approvedEl = document.getElementById('faculty-approved-count');
        const rejectedEl = document.getElementById('faculty-rejected-count');

        if (pendingEl) pendingEl.textContent = pendingCount;
        if (approvedEl) approvedEl.textContent = approvedCount;
        if (rejectedEl) rejectedEl.textContent = rejectedCount;
    };

    const renderQueueTable = (activities, page = queuePage) => {
        const tbody = document.getElementById('faculty-queue-tbody');
        if (!tbody) return;

        const countEl = document.getElementById('faculty-queue-count');
        if (countEl) countEl.textContent = `${activities.length} pending`;

        if (activities.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;" class="text-muted">🎉 Clear queue! No pending student activity submissions requiring verification.</td></tr>`;
            const pag = document.getElementById('faculty-pagination');
            if (pag) pag.innerHTML = '';
            return;
        }

        const state = Utils.paginate(activities, page, PER_PAGE);
        queuePage = state.current;

        tbody.innerHTML = state.items.map(a => {
            const certCell = a.certificate
                ? `<button class="certificate-chip" onclick="FacultyModule.viewCertificate('${a.id}')">📄 View</button>`
                : `<span class="text-muted" style="font-size:0.75rem;">No upload</span>`;

            return `
            <tr>
                <td><strong>${Utils.escapeHtml(a.studentName)}</strong><div style="font-size:0.75rem;" class="text-muted">${Utils.escapeHtml(a.registerNo || '')} • ${Utils.escapeHtml(a.department || '')}</div></td>
                <td><strong>${Utils.escapeHtml(a.title)}</strong><div style="font-size:0.75rem;" class="text-muted">${Utils.escapeHtml(a.organizer || '')}</div></td>
                <td><span class="badge badge-info">${Utils.escapeHtml(a.category)}</span></td>
                <td>${Utils.escapeHtml(a.level)}</td>
                <td>${Utils.formatDate(a.date)}</td>
                <td><span class="badge badge-pending">Pending</span></td>
                <td>${certCell}</td>
                <td>
                    <button class="btn btn-sm btn-accent" onclick="FacultyModule.approveActivity('${a.id}')">Approve</button>
                    <button class="btn btn-sm btn-danger" onclick="FacultyModule.rejectActivity('${a.id}')">Reject</button>
                </td>
            </tr>
        `;
        }).join('');

        Utils.renderPagination(document.getElementById('faculty-pagination'), state, 'FacultyModule.goToPage');
    };

    const goToPage = (page) => {
        queuePage = page;
        const searchInput = document.getElementById('faculty-search-input');
        const categorySelect = document.getElementById('faculty-filter-category');
        const levelSelect = document.getElementById('faculty-filter-level');
        applyFilterSet(
            searchInput ? searchInput.value : '',
            categorySelect ? categorySelect.value : '',
            levelSelect ? levelSelect.value : ''
        );
    };

    const applyFilterSet = (query, category, level) => {
        const q = (query || '').toLowerCase();
        const filtered = pendingActivities.filter(a => {
            const matchesQuery = !q
                || (a.studentName && a.studentName.toLowerCase().includes(q))
                || (a.registerNo && a.registerNo.toLowerCase().includes(q))
                || (a.title && a.title.toLowerCase().includes(q));
            const matchesCategory = !category || a.category === category;
            const matchesLevel = !level || a.level === level;
            return matchesQuery && matchesCategory && matchesLevel;
        });
        renderQueueTable(filtered, queuePage);
    };

    const setupFilters = () => {
        const searchInput = document.getElementById('faculty-search-input');
        const categorySelect = document.getElementById('faculty-filter-category');
        const levelSelect = document.getElementById('faculty-filter-level');

        const applyFilters = () => {
            queuePage = 1;
            applyFilterSet(
                searchInput ? searchInput.value : '',
                categorySelect ? categorySelect.value : '',
                levelSelect ? levelSelect.value : ''
            );
        };

        if (searchInput) searchInput.addEventListener('input', applyFilters);
        if (categorySelect) categorySelect.addEventListener('change', applyFilters);
        if (levelSelect) levelSelect.addEventListener('change', applyFilters);
    };

    const viewCertificate = (id) => {
        const act = pendingActivities.find(a => a.id === id);
        if (act && act.certificate) {
            Utils.showCertificateModal(act.certificate, act.certificateName || act.title || 'Certificate');
        }
    };

    const approveActivity = async (id) => {
        const act = await StorageEngine.getById('activities', id);
        if (act) {
            act.status = 'Approved';
            act.remarks = 'Verified and approved by Faculty.';
            await StorageEngine.save('activities', act);
            await NotificationCenter.create({
                userId: act.studentId,
                type: 'success',
                title: 'Activity Approved ✅',
                message: `Your activity "${act.title}" was verified and approved. ${act.points || 10} XP awarded!`
            });
            await FeedService.add({
                type: 'activity_approved',
                message: `${act.studentName}'s "${act.title}" was approved (+${act.points || 10} XP)`,
                icon: '✅',
                actorName: currentUser.name,
                actorRole: currentUser.role,
                actorId: currentUser.id,
                meta: { activityId: act.id }
            });
            await AuditService.record({
                action: 'ACTIVITY_APPROVED',
                detail: `"${act.title}" by ${act.studentName}`
            });
            Notifications.success(`Approved "${act.title}" for ${act.studentName}`);
            await loadQueue();
        }
    };

    const rejectActivity = async (id) => {
        const reason = prompt('Enter reason for rejection/feedback:', 'Incomplete certificate upload.');
        if (reason !== null) {
            const act = await StorageEngine.getById('activities', id);
            if (act) {
                act.status = 'Rejected';
                act.remarks = reason;
                await StorageEngine.save('activities', act);
                await NotificationCenter.create({
                    userId: act.studentId,
                    type: 'danger',
                    title: 'Activity Needs Revision',
                    message: `Your activity "${act.title}" was rejected. Reason: ${reason || 'No reason provided.'}`
                });
                await FeedService.add({
                    type: 'activity_rejected',
                    message: `${act.studentName}'s "${act.title}" was sent back for revision`,
                    icon: '↩️',
                    actorName: currentUser.name,
                    actorRole: currentUser.role,
                    actorId: currentUser.id,
                    meta: { activityId: act.id }
                });
                await AuditService.record({
                    action: 'ACTIVITY_REJECTED',
                    detail: `"${act.title}" by ${act.studentName} — ${reason}`
                });
                Notifications.danger(`Rejected "${act.title}"`);
                await loadQueue();
            }
        }
    };

    return {
        init,
        approveActivity,
        rejectActivity,
        viewCertificate,
        goToPage
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('faculty.html')) {
        FacultyModule.init();
    }
});
