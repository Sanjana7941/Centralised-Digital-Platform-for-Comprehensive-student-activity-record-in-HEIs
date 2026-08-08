/**
 * Student Dashboard & Activity CRUD Module
 */
const StudentModule = (() => {
    let currentUser = null;
    let studentActivities = [];
    let filteredActivities = [];

    const init = async () => {
        currentUser = Auth.requireAuth(['Student']);
        if (!currentUser) return;

        updateProfileUI();
        await loadActivities();
        await loadJobs();
        setupEventListeners();
        setupFilters();
    };

    const updateProfileUI = () => {
        document.querySelectorAll('.student-name').forEach(el => el.textContent = currentUser.name);
        document.querySelectorAll('.student-regno').forEach(el => el.textContent = currentUser.registerNo || 'N/A');
        document.querySelectorAll('.student-dept').forEach(el => el.textContent = currentUser.department || 'N/A');
        document.querySelectorAll('.student-cgpa').forEach(el => el.textContent = currentUser.cgpa || '0.00');

        const avatarEl = document.getElementById('student-avatar');
        if (avatarEl) {
            const initials = currentUser.name.split(' ').map(n => n[0]).join('');
            avatarEl.textContent = initials.toUpperCase();
        }
    };

    const loadActivities = async () => {
        const all = await StorageEngine.getAll('activities');
        studentActivities = all.filter(a => a.studentId === currentUser.id || a.registerNo === currentUser.registerNo);

        renderActivityTable(studentActivities);
        renderMetrics();
        renderBadgesAndXP();
        renderLevel();
        await renderLeaderboard();
        renderFeed();
    };

    const renderLevel = () => {
        const ring = document.getElementById('student-level-ring');
        if (!ring) return;
        const xp = Utils.calculateXP(studentActivities);
        const lvl = Utils.getLevel(xp);
        ring.style.setProperty('--pct', (lvl.progress) + '%');
        const inner = ring.querySelector('.level-ring-inner');
        if (inner) {
            inner.innerHTML = `<strong style="font-size:1.15rem;">${lvl.level}</strong><span style="font-size:0.6rem;" class="text-muted">LVL</span>`;
        }
        const label = document.getElementById('student-level-label');
        if (label) label.textContent = `${lvl.title} · Level ${lvl.level}`;
        const bar = document.getElementById('student-xp-bar');
        if (bar) {
            bar.style.width = lvl.progress + '%';
            const note = document.getElementById('student-xp-note');
            if (note) note.textContent = `${xp} XP · ${lvl.remaining} XP to next level`;
        }
    };

    const renderLeaderboard = async () => {
        const container = document.getElementById('student-leaderboard-container');
        if (!container) return;

        const users = await StorageEngine.getAll('users');
        const activities = await StorageEngine.getAll('activities');
        const ranked = users
            .filter(u => u.role === 'Student')
            .map(s => {
                const acts = activities.filter(a => a.studentId === s.id || a.registerNo === s.registerNo);
                return { ...s, xp: Utils.calculateXP(acts) };
            })
            .sort((a, b) => b.xp - a.xp)
            .slice(0, 5);

        if (!ranked.length) {
            container.innerHTML = '<p class="text-muted">No ranked students yet.</p>';
            return;
        }

        container.innerHTML = ranked.map((s, i) => {
            const rankClass = i === 0 ? 'rank-1' : i === 1 ? 'rank-2' : i === 2 ? 'rank-3' : 'rank-other';
            const mine = s.id === currentUser.id;
            const lvl = Utils.getLevel(s.xp);
            return `
                <div style="display:flex; align-items:center; gap:0.9rem; padding:0.65rem 0; border-bottom:1px solid var(--border-color); ${mine ? 'background:var(--primary-light); border-radius:var(--radius-md); padding-left:0.75rem;' : ''}">
                    <div class="rank-badge ${rankClass}">${i + 1}</div>
                    <div style="flex:1; min-width:0;">
                        <strong>${Utils.escapeHtml(s.name)}</strong> ${mine ? '<span class="badge badge-primary">You</span>' : ''}
                        <div class="text-muted" style="font-size:0.75rem;">${Utils.escapeHtml(s.department || '')} · Level ${lvl.level} ${Utils.escapeHtml(lvl.title)}</div>
                    </div>
                    <div style="text-align:right;">
                        <strong class="text-primary">${s.xp} XP</strong>
                        <div class="text-muted" style="font-size:0.7rem;">${s.cgpa ? 'CGPA ' + s.cgpa : ''}</div>
                    </div>
                </div>
            `;
        }).join('');
    };

    const renderFeed = async () => {
        const container = document.getElementById('student-feed-container');
        if (!container) return;
        const all = await FeedService.getAll();
        const mine = all.filter(f => f.actorId === currentUser.id || (f.meta && f.meta.eventId));
        FeedService.renderFeed(container, (mine.length ? mine : all).slice(0, 8));
    };

    const setupFilters = () => {
        const searchInput = document.getElementById('student-search-input');
        const categorySelect = document.getElementById('student-filter-category');
        const statusSelect = document.getElementById('student-filter-status');

        const applyFilters = () => {
            const query = (searchInput ? searchInput.value : '').toLowerCase();
            const category = categorySelect ? categorySelect.value : '';
            const status = statusSelect ? statusSelect.value : '';

            filteredActivities = studentActivities.filter(a => {
                const matchesQuery = !query
                    || (a.title && a.title.toLowerCase().includes(query))
                    || (a.organizer && a.organizer.toLowerCase().includes(query));
                const matchesCategory = !category || a.category === category;
                const matchesStatus = !status || a.status === status;
                return matchesQuery && matchesCategory && matchesStatus;
            });

            renderActivityTable(filteredActivities);
        };

        if (searchInput) searchInput.addEventListener('input', applyFilters);
        if (categorySelect) categorySelect.addEventListener('change', applyFilters);
        if (statusSelect) statusSelect.addEventListener('change', applyFilters);
    };

    const renderMetrics = () => {
        const total = studentActivities.length;
        const approved = studentActivities.filter(a => a.status === 'Approved').length;
        const pending = studentActivities.filter(a => a.status === 'Pending').length;
        const xp = Utils.calculateXP(studentActivities);

        const totalEl = document.getElementById('metric-total-activities');
        const approvedEl = document.getElementById('metric-approved-activities');
        const pendingEl = document.getElementById('metric-pending-activities');
        const xpEl = document.getElementById('metric-total-xp');

        if (totalEl) totalEl.textContent = total;
        if (approvedEl) approvedEl.textContent = approved;
        if (pendingEl) pendingEl.textContent = pending;
        if (xpEl) xpEl.textContent = `${xp} XP`;
    };

    const renderBadgesAndXP = () => {
        const badgesContainer = document.getElementById('student-badges-container');
        if (!badgesContainer) return;

        const badges = Utils.getBadgesForStudent(studentActivities);
        if (badges.length === 0) {
            badgesContainer.innerHTML = `<p class="text-muted" style="font-size:0.85rem;">No badges earned yet. Submit activities to unlock achievement badges!</p>`;
            return;
        }

        badgesContainer.innerHTML = badges.map(b => `
            <div style="display:flex; align-items:center; gap:0.5rem; background:var(--primary-light); padding:0.4rem 0.75rem; border-radius:var(--radius-full); border:1px solid var(--border-color);" title="${b.desc}">
                <span>${b.icon}</span>
                <span style="font-weight:600; font-size:0.8rem; color:var(--primary);">${b.name}</span>
            </div>
        `).join('');
    };

    const renderActivityTable = (activities) => {
        const tbody = document.getElementById('student-activities-tbody');
        if (!tbody) return;

        const countEl = document.getElementById('student-filter-count');
        if (countEl) countEl.textContent = `${activities.length} shown`;

        if (activities.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;" class="text-muted">No activity records found. Click "Add New Activity" to record your achievements.</td></tr>`;
            return;
        }

        tbody.innerHTML = activities.map(a => {
            const certCell = a.certificate
                ? `<button class="certificate-chip" onclick="StudentModule.viewCertificate('${a.id}')">📄 View</button>`
                : `<span class="text-muted" style="font-size:0.75rem;">—</span>`;

            return `
            <tr>
                <td><strong>${Utils.escapeHtml(a.title)}</strong><div style="font-size:0.75rem;" class="text-muted">${Utils.escapeHtml(a.organizer || '')}</div></td>
                <td><span class="badge badge-info">${Utils.escapeHtml(a.category)}</span></td>
                <td>${Utils.escapeHtml(a.level)}</td>
                <td>${Utils.formatDate(a.date)}</td>
                <td><span class="badge badge-${a.status.toLowerCase()}">${Utils.escapeHtml(a.status)}</span></td>
                <td><strong>${a.points || 10} XP</strong></td>
                <td>${certCell}</td>
                <td>
                    <button class="btn btn-sm btn-outline" onclick="StudentModule.editActivity('${a.id}')">Edit</button>
                    <button class="btn btn-sm btn-danger" onclick="StudentModule.deleteActivity('${a.id}')">Delete</button>
                </td>
            </tr>
        `;
        }).join('');
    };

    const setupEventListeners = () => {
        const addBtn = document.getElementById('add-activity-btn');
        if (addBtn) {
            addBtn.addEventListener('click', () => openActivityModal());
        }

        const modalClose = document.getElementById('activity-modal-close');
        if (modalClose) {
            modalClose.addEventListener('click', () => closeActivityModal());
        }

        const form = document.getElementById('activity-form');
        if (form) {
            form.addEventListener('submit', handleFormSubmit);
        }
    };

    const openActivityModal = (activity = null) => {
        const modal = document.getElementById('activity-modal');
        const form = document.getElementById('activity-form');
        if (!modal || !form) return;

        form.reset();
        document.getElementById('activity-id').value = activity ? activity.id : '';
        document.getElementById('activity-certificate-data').value = '';
        document.getElementById('activity-certificate-name').value = '';
        document.getElementById('certificate-preview-container').innerHTML = '';

        if (activity) {
            document.getElementById('activity-title').value = activity.title;
            document.getElementById('activity-category').value = activity.category;
            document.getElementById('activity-level').value = activity.level;
            document.getElementById('activity-date').value = activity.date;
            document.getElementById('activity-organizer').value = activity.organizer;
            document.getElementById('activity-description').value = activity.description || '';
            if (activity.certificate) {
                document.getElementById('activity-certificate-data').value = activity.certificate;
                document.getElementById('activity-certificate-name').value = activity.certificateName || 'certificate';
                renderCertificatePreview(activity.certificate, activity.certificateName || 'certificate');
            }
        }

        modal.classList.add('active');
    };

    const previewCertificate = (event) => {
        const file = event.target.files && event.target.files[0];
        const container = document.getElementById('certificate-preview-container');
        if (!file) {
            if (container) container.innerHTML = '';
            return;
        }

        if (file.size > 512 * 1024) {
            Notifications.danger('Certificate too large. Maximum allowed size is 500KB.');
            event.target.value = '';
            if (container) container.innerHTML = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const dataUrl = e.target.result;
            document.getElementById('activity-certificate-data').value = dataUrl;
            document.getElementById('activity-certificate-name').value = file.name;
            renderCertificatePreview(dataUrl, file.name);
        };
        reader.readAsDataURL(file);
    };

    const renderCertificatePreview = (dataUrl, name) => {
        const container = document.getElementById('certificate-preview-container');
        if (!container) return;
        container.innerHTML = `
            <div class="certificate-preview">
                <img src="${dataUrl}" alt="Certificate preview">
                <div class="certificate-meta">
                    <div class="certificate-name">${Utils.escapeHtml(name)}</div>
                    <div class="text-muted" style="font-size:0.72rem;">Ready for verification</div>
                </div>
                <button type="button" class="btn btn-sm btn-outline" onclick="Utils.showCertificateModal(document.getElementById('activity-certificate-data').value, document.getElementById('activity-certificate-name').value)">Preview</button>
            </div>
        `;
    };

    const viewCertificate = (id) => {
        const act = studentActivities.find(a => a.id === id);
        if (act && act.certificate) {
            Utils.showCertificateModal(act.certificate, act.certificateName || act.title || 'Certificate');
        }
    };

    const closeActivityModal = () => {
        const modal = document.getElementById('activity-modal');
        if (modal) modal.classList.remove('active');
    };

    const handleFormSubmit = async (e) => {
        e.preventDefault();

        const id = document.getElementById('activity-id').value;
        const title = document.getElementById('activity-title').value.trim();
        const category = document.getElementById('activity-category').value;
        const level = document.getElementById('activity-level').value;
        const date = document.getElementById('activity-date').value;
        const organizer = document.getElementById('activity-organizer').value.trim();
        const description = document.getElementById('activity-description').value.trim();
        const certificate = document.getElementById('activity-certificate-data').value || undefined;
        const certificateName = document.getElementById('activity-certificate-name').value || undefined;

        if (!title || !category || !level || !date) {
            Notifications.warning('Please fill in all required fields.');
            return;
        }

        const activityData = {
            id: id || undefined,
            studentId: currentUser.id,
            studentName: currentUser.name,
            registerNo: currentUser.registerNo || 'N/A',
            department: currentUser.department || 'General',
            title,
            category,
            level,
            date,
            organizer,
            description,
            certificate,
            certificateName,
            status: 'Pending',
            points: level === 'International' ? 50 : level === 'National' ? 30 : level === 'State' ? 20 : 10,
            facultyName: await resolveFacultyName(currentUser.department)
        };

        await StorageEngine.save('activities', activityData);
        Notifications.success('Activity saved successfully. Submitted for faculty verification!');

        await FeedService.add({
            type: 'activity_added',
            message: `${currentUser.name} submitted "${title}" for verification`,
            icon: '📝',
            actorName: currentUser.name,
            actorRole: currentUser.role,
            actorId: currentUser.id,
            meta: { activityId: activityData.id }
        });
        await AuditService.record({
            action: 'ACTIVITY_SUBMITTED',
            detail: `"${title}" (${category}, ${level})`
        });

        if (!id) {
            // Notify staff of the new submission
            const staff = (await StorageEngine.getAll('users')).filter(u => ['Faculty', 'HOD', 'Administrator'].includes(u.role));
            for (const s of staff) {
                await NotificationCenter.create({
                    userId: s.id,
                    type: 'info',
                    title: 'New Activity Submission',
                    message: `${currentUser.name} (${currentUser.registerNo || ''}) submitted "${title}" for verification.`
                });
            }
        }

        closeActivityModal();
        await loadActivities();
    };

    const resolveFacultyName = async (department) => {
        const users = await StorageEngine.getAll('users');
        const faculty = users.find(u => u.role === 'Faculty' && u.department === department);
        return faculty ? faculty.name : (users.find(u => u.role === 'Faculty') ? users.find(u => u.role === 'Faculty').name : 'Department Faculty');
    };

    /* ===== Job Openings ===== */
    const isJobOpen = (job) => String(job && job.status).toLowerCase() === 'open';

    const formatCtc = (ctc) => {
        if (!ctc) return '—';
        const str = String(ctc);
        if (str.toLowerCase().includes('lpa')) return str;
        if (!isNaN(Number(str)) && str.trim() !== '') return `₹${str} LPA`;
        return str;
    };

    const loadJobs = async () => {
        const jobs = (await StorageEngine.getAll('jobs')).filter(isJobOpen);
        const applications = (await StorageEngine.getAll('applications')).filter(a => a.studentId === currentUser.id);
        const appliedJobIds = new Set(applications.map(a => a.jobId));

        renderJobPostings(jobs, appliedJobIds);
    };

    const renderJobPostings = (jobs, appliedJobIds) => {
        const container = document.getElementById('student-jobs-container');
        if (!container) return;

        if (jobs.length === 0) {
            container.innerHTML = `<div class="empty-state" style="padding:1.5rem; text-align:center;" class="text-muted">No open job postings right now. Check back soon!</div>`;
            return;
        }

        container.innerHTML = jobs.map(job => {
            const applied = appliedJobIds.has(job.id);
            const skills = (job.skills || []).slice(0, 4).map(sk => `<span class="badge badge-info">${Utils.escapeHtml(sk)}</span>`).join(' ');
            return `
                <div class="job-card">
                    <div style="flex:1; min-width:0;">
                        <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                            <strong>${Utils.escapeHtml(job.title)}</strong>
                            <span class="badge badge-success">Open</span>
                        </div>
                        <div class="text-muted" style="font-size:0.8rem; margin-top:0.2rem;">
                            ${Utils.escapeHtml(job.company)} · ${Utils.escapeHtml(job.location || 'Remote')} · ${formatCtc(job.ctc)}
                        </div>
                        ${skills ? `<div style="margin-top:0.5rem;">${skills}</div>` : ''}
                    </div>
                    <div style="text-align:right;">
                        ${applied
                            ? '<span class="badge badge-info">✓ Applied</span>'
                            : `<button class="btn btn-sm btn-primary" onclick="StudentModule.applyJob('${job.id}')">Apply Now</button>`}
                    </div>
                </div>
            `;
        }).join('');
    };

    const applyJob = async (jobId) => {
        const jobs = await StorageEngine.getAll('jobs');
        const job = jobs.find(j => j.id === jobId && isJobOpen(j));
        if (!job) {
            Notifications.danger('This job posting is no longer open.');
            return;
        }

        const existing = await StorageEngine.getByIndex('applications', 'studentId', currentUser.id);
        if (existing.some(a => a.jobId === jobId)) {
            Notifications.warning('You have already applied to this job.');
            return;
        }

        await StorageEngine.put('applications', {
            id: Core.uid('app'),
            jobId,
            studentId: currentUser.id,
            studentName: currentUser.name,
            registerNo: currentUser.registerNo,
            department: currentUser.department,
            stage: 'Applied',
            appliedAt: Core.now(),
            updatedAt: Core.now()
        });

        await FeedService.add({
            type: 'placement',
            message: `${currentUser.name} applied for ${job.title} at ${job.company}.`,
            icon: '💼',
            actorName: currentUser.name,
            actorRole: currentUser.role,
            actorId: currentUser.id,
            meta: { jobId }
        });

        if (AuditService) AuditService.record({
            action: 'JOB_APPLIED',
            actor: currentUser.id,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            detail: `Applied for ${job.title} at ${job.company}`
        });

        const officers = (await StorageEngine.getAll('users')).filter(u => u.role === 'Placement Officer');
        for (const o of officers) {
            await NotificationCenter.create({
                userId: o.id,
                type: 'info',
                title: 'New Job Application',
                message: `${currentUser.name} (${currentUser.registerNo || ''}) applied for ${job.title} at ${job.company}.`
            });
        }

        Notifications.success(`Application submitted for ${job.title}!`);
        await loadJobs();
    };


    const editActivity = (id) => {
        const act = studentActivities.find(a => a.id === id);
        if (act) openActivityModal(act);
    };

    const deleteActivity = async (id) => {
        if (confirm('Are you sure you want to delete this activity record?')) {
            await StorageEngine.deleteById('activities', id);
            Notifications.success('Activity deleted.');
            await loadActivities();
        }
    };

    return {
        init,
        editActivity,
        deleteActivity,
        previewCertificate,
        viewCertificate,
        applyJob
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('student.html')) {
        StudentModule.init();
    }
});
