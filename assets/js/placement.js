/**
 * Placement Officer Skill Matrix, Readiness & Job Pipeline Module
 */
const PlacementModule = (() => {
    let currentUser = null;
    let studentPool = [];
    let jobs = [];
    let applications = [];

    const STAGES = ['Applied', 'Shortlisted', 'Interview', 'Offer'];

    const isJobOpen = (job) => String(job && job.status).toLowerCase() === 'open';

    const formatCtc = (ctc) => {
        if (!ctc) return '—';
        const str = String(ctc);
        if (str.toLowerCase().includes('lpa')) return str;
        if (!isNaN(Number(str)) && str.trim() !== '') return `₹${str} LPA`;
        return str;
    };

    const init = async () => {
        currentUser = Auth.requireAuth(['Placement Officer', 'Administrator', 'HOD']);
        if (!currentUser) return;

        await loadStudentPool();
        await loadJobs();
        await loadApplications();
        setupFilters();
        renderMetrics();
    };

    const loadStudentPool = async () => {
        const users = await StorageEngine.getAll('users');
        const activities = await StorageEngine.getAll('activities');
        const students = users.filter(u => u.role === 'Student');

        studentPool = students.map(s => {
            const studentActs = activities.filter(a => a.studentId === s.id || a.registerNo === s.registerNo);
            const placementScore = Utils.calculatePlacementScore(s, studentActs);
            return {
                ...s,
                activities: studentActs,
                placementScore
            };
        }).sort((a, b) => b.placementScore - a.placementScore);

        renderStudentTable(studentPool);
    };

    const renderMetrics = () => {
        const total = studentPool.length;
        const readyCount = studentPool.filter(s => s.placementScore >= 75).length;
        const openJobs = jobs.filter(isJobOpen).length;

        const setText = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        };

        setText('plc-total-candidates', total);
        setText('plc-ready-candidates', readyCount);
        setText('plc-open-jobs', openJobs);
        setText('plc-total-applications', applications.length);

        const pipelineCount = document.getElementById('plc-pipeline-count');
        if (pipelineCount) pipelineCount.textContent = `${applications.length} Applications`;
    };

    const renderStudentTable = (pool) => {
        const tbody = document.getElementById('placement-candidates-tbody');
        if (!tbody) return;

        if (pool.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;" class="text-muted">No student candidates found matching the selected criteria.</td></tr>`;
            return;
        }

        tbody.innerHTML = pool.map(s => {
            const scoreClass = s.placementScore >= 75 ? 'badge-success' : s.placementScore >= 50 ? 'badge-warning' : 'badge-danger';
            const skillsBadges = (s.skills || ['JavaScript', 'Python']).slice(0, 3).map(sk => `<span class="badge badge-info">${Utils.escapeHtml(sk)}</span>`).join(' ');

            return `
                <tr>
                    <td><strong>${Utils.escapeHtml(s.name)}</strong><div style="font-size:0.75rem;" class="text-muted">${Utils.escapeHtml(s.registerNo || '')}</div></td>
                    <td>${Utils.escapeHtml(s.department)}</td>
                    <td><strong>${s.cgpa || '8.5'}</strong></td>
                    <td>${skillsBadges}</td>
                    <td><span class="badge ${scoreClass}">${s.placementScore} / 100</span></td>
                    <td>
                        ${s.github ? `<a href="${Utils.escapeHtml(s.github)}" target="_blank" rel="noopener" style="margin-right:8px;">GitHub</a>` : ''}
                        ${s.linkedin ? `<a href="${Utils.escapeHtml(s.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>` : ''}
                    </td>
                    <td>
                        <a href="portfolio.html?studentId=${s.id}" class="btn btn-sm btn-primary" target="_blank">View Portfolio</a>
                    </td>
                </tr>
            `;
        }).join('');
    };

    /* ===== Jobs CRUD ===== */
    const loadJobs = async () => {
        jobs = await StorageEngine.getAll('jobs');
        renderJobs();
    };

    const renderJobs = () => {
        const tbody = document.getElementById('placement-jobs-tbody');
        if (!tbody) return;

        if (jobs.length === 0) {
            tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;" class="text-muted">No job postings yet. Click "＋ Add Job" to create the first posting.</td></tr>`;
            return;
        }

        const sorted = [...jobs].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

        tbody.innerHTML = sorted.map(job => {
            const appCount = applications.filter(a => a.jobId === job.id).length;
            const isOpen = isJobOpen(job);
            const statusBadge = isOpen
                ? '<span class="badge badge-success">Open</span>'
                : '<span class="badge badge-danger">Closed</span>';
            return `
                <tr>
                    <td><strong>${Utils.escapeHtml(job.title)}</strong></td>
                    <td>${Utils.escapeHtml(job.company)}</td>
                    <td>${Utils.escapeHtml(job.location || '—')}</td>
                    <td>${formatCtc(job.ctc)}</td>
                    <td>${job.openings || 1}</td>
                    <td>${job.deadline ? Utils.escapeHtml(job.deadline) : '—'}</td>
                    <td>${appCount}</td>
                    <td>${statusBadge}</td>
                    <td style="white-space:nowrap;">
                        <button class="btn btn-sm btn-ghost" onclick="PlacementModule.openJobModal('${job.id}')">Edit</button>
                        <button class="btn btn-sm btn-ghost" onclick="PlacementModule.toggleJobStatus('${job.id}')">${isOpen ? 'Close' : 'Reopen'}</button>
                        <button class="btn btn-sm btn-danger" onclick="PlacementModule.deleteJob('${job.id}')">Delete</button>
                    </td>
                </tr>
            `;
        }).join('');
    };

    const openJobModal = (jobId) => {
        const modal = document.getElementById('placement-job-modal');
        const titleEl = document.getElementById('placement-job-modal-title');
        const existing = jobId ? jobs.find(j => j.id === jobId) : null;

        titleEl.textContent = existing ? 'Edit Job Posting' : 'Add Job Posting';

        document.getElementById('plc-job-id').value = existing ? existing.id : '';
        document.getElementById('plc-job-title').value = existing ? existing.title : '';
        document.getElementById('plc-job-company').value = existing ? existing.company : '';
        document.getElementById('plc-job-location').value = existing ? (existing.location || '') : '';
        document.getElementById('plc-job-ctc').value = existing ? (existing.ctc || '') : '';
        document.getElementById('plc-job-openings').value = existing ? (existing.openings || 1) : 1;
        document.getElementById('plc-job-skills').value = existing ? (existing.skills || []).join(', ') : '';
        document.getElementById('plc-job-description').value = existing ? (existing.description || '') : '';
        document.getElementById('plc-job-deadline').value = existing ? (existing.deadline || '') : '';

        modal.classList.add('active');
    };

    const closeJobModal = () => {
        const modal = document.getElementById('placement-job-modal');
        if (modal) modal.classList.remove('active');
    };

    const saveJob = async () => {
        const id = document.getElementById('plc-job-id').value;
        const title = document.getElementById('plc-job-title').value.trim();
        const company = document.getElementById('plc-job-company').value.trim();

        if (!title || !company) {
            Notifications.danger('Job title and company are required.');
            return;
        }

        const payload = {
            title,
            company,
            location: document.getElementById('plc-job-location').value.trim(),
            ctc: Number(document.getElementById('plc-job-ctc').value) || 0,
            openings: Number(document.getElementById('plc-job-openings').value) || 1,
            skills: document.getElementById('plc-job-skills').value.split(',').map(s => s.trim()).filter(Boolean),
            description: document.getElementById('plc-job-description').value.trim(),
            deadline: document.getElementById('plc-job-deadline').value,
            status: 'open'
        };

        if (id) {
            const existing = jobs.find(j => j.id === id);
            if (existing) {
                await StorageEngine.put('jobs', { ...existing, ...payload });
                Notifications.success('Job posting updated.');
            }
        } else {
            await StorageEngine.put('jobs', {
                ...payload,
                id: Core.uid('job'),
                status: 'open',
                createdAt: Core.now()
            });
            Notifications.success('Job posting created.');
        }

        closeJobModal();
        await loadJobs();
        renderMetrics();
        if (AuditService) AuditService.record({
            action: 'JOB_SAVED',
            actor: currentUser.id,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            detail: `${id ? 'Updated' : 'Created'} job: ${company} — ${title}`
        });
    };

    const toggleJobStatus = async (jobId) => {
        const job = jobs.find(j => j.id === jobId);
        if (!job) return;
        const wasOpen = isJobOpen(job);
        await StorageEngine.put('jobs', { ...job, status: wasOpen ? 'closed' : 'open' });
        Notifications.info(`Job "${job.title}" ${wasOpen ? 'closed' : 'reopened'}.`);
        await loadJobs();
        renderMetrics();
        if (AuditService) AuditService.record({
            action: 'JOB_STATUS',
            actor: currentUser.id,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            detail: `${job.company} — ${job.title} ${wasOpen ? 'closed' : 'reopened'}`
        });
    };

    const deleteJob = async (jobId) => {
        const job = jobs.find(j => j.id === jobId);
        if (!job) return;
        if (!confirm(`Delete job posting "${job.title}" at ${job.company}?`)) return;

        await StorageEngine.remove('jobs', jobId);

        const related = applications.filter(a => a.jobId === jobId);
        for (const app of related) {
            await StorageEngine.remove('applications', app.id);
        }

        Notifications.success('Job posting deleted.');
        await loadJobs();
        await loadApplications();
        renderMetrics();
        if (AuditService) AuditService.record({
            action: 'JOB_DELETED',
            actor: currentUser.id,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            detail: `Deleted job: ${job.company} — ${job.title}`
        });
    };

    /* ===== Applications Pipeline ===== */
    const loadApplications = async () => {
        applications = await StorageEngine.getAll('applications');
        renderApplications();
    };

    const renderApplications = () => {
        const tbody = document.getElementById('placement-applications-tbody');
        if (!tbody) return;

        if (applications.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;" class="text-muted">No applications yet. Students can apply from their dashboard when jobs are open.</td></tr>`;
            return;
        }

        const sorted = [...applications].sort((a, b) => new Date(b.appliedAt) - new Date(a.appliedAt));

        tbody.innerHTML = sorted.map(app => {
            const job = jobs.find(j => j.id === app.jobId) || {};
            const student = studentPool.find(s => s.id === app.studentId);
            const stageIdx = STAGES.indexOf(app.stage);
            const nextStage = stageIdx >= 0 && stageIdx < STAGES.length - 1 ? STAGES[stageIdx + 1] : null;
            const stageClass = app.stage === 'Offer' ? 'badge-success' : app.stage === 'Interview' ? 'badge-primary' : app.stage === 'Shortlisted' ? 'badge-info' : 'badge-warning';

            return `
                <tr>
                    <td><strong>${Utils.escapeHtml(student ? student.name : 'Unknown')}</strong><div style="font-size:0.75rem;" class="text-muted">${Utils.escapeHtml(student ? student.department : '')}</div></td>
                    <td>${Utils.escapeHtml(job.title || '—')}<div style="font-size:0.75rem;" class="text-muted">${Utils.escapeHtml(job.company || '')}</div></td>
                    <td>${Utils.fmtDate(app.appliedAt)}</td>
                    <td><span class="badge ${stageClass}">${app.stage}</span></td>
                    <td>
                        ${nextStage
                            ? `<button class="btn btn-sm btn-primary" onclick="PlacementModule.advanceStage('${app.id}')">→ ${nextStage}</button>`
                            : '<span class="text-muted" style="font-size:0.8rem;">Final stage</span>'}
                    </td>
                </tr>
            `;
        }).join('');
    };

    const advanceStage = async (appId) => {
        const app = applications.find(a => a.id === appId);
        if (!app) return;

        const stageIdx = STAGES.indexOf(app.stage);
        const next = stageIdx >= 0 && stageIdx < STAGES.length - 1 ? STAGES[stageIdx + 1] : null;
        if (!next) return;

        await StorageEngine.put('applications', { ...app, stage: next, updatedAt: Core.now() });

        const job = jobs.find(j => j.id === app.jobId) || {};
        if (FeedService) FeedService.add({
            type: 'placement',
            message: `${app.studentName || 'A student'} advanced to "${next}" for ${job.title || 'a role'} at ${job.company || 'a company'}.`,
            icon: '💼',
            actorName: currentUser.name,
            actorRole: currentUser.role,
            actorId: currentUser.id
        });

        if (AuditService) AuditService.record({
            action: 'APPLICATION_STAGE',
            actor: currentUser.id,
            actorName: currentUser.name,
            actorRole: currentUser.role,
            detail: `Advanced ${app.studentName || 'student'} to ${next} — ${job.company || ''} ${job.title || ''}`
        });

        Notifications.success(`Application moved to "${next}".`);
        await loadApplications();
        renderMetrics();
    };

    const setupFilters = () => {
        const searchInput = document.getElementById('plc-search-input');
        const minCgpaSelect = document.getElementById('plc-min-cgpa');

        const filterPool = () => {
            const query = (searchInput ? searchInput.value : '').toLowerCase();
            const minCgpa = Number(minCgpaSelect ? minCgpaSelect.value : 0);

            const filtered = studentPool.filter(s => {
                const matchesName = s.name.toLowerCase().includes(query) || (s.registerNo && s.registerNo.includes(query));
                const matchesCgpa = (Number(s.cgpa) || 0) >= minCgpa;
                return matchesName && matchesCgpa;
            });

            renderStudentTable(filtered);
        };

        if (searchInput) searchInput.addEventListener('input', filterPool);
        if (minCgpaSelect) minCgpaSelect.addEventListener('change', filterPool);
    };

    const exportTalentPoolCSV = () => {
        const exportData = studentPool.map(s => ({
            Name: s.name,
            RegisterNo: s.registerNo,
            Department: s.department,
            CGPA: s.cgpa,
            PlacementScore: s.placementScore,
            Skills: (s.skills || []).join('; '),
            Email: s.email,
            Phone: s.phone
        }));
        Utils.exportToCSV('placement_talent_pool.csv', exportData);
        Notifications.success('Talent pool exported to CSV!');
    };

    return {
        init,
        exportTalentPoolCSV,
        openJobModal,
        closeJobModal,
        saveJob,
        toggleJobStatus,
        deleteJob,
        advanceStage
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('placement.html')) {
        PlacementModule.init();
    }
});
