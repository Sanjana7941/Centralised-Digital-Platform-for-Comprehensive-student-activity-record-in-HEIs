/**
 * HOD Department Overview & Rankings Module
 */
const HODModule = (() => {
    let currentUser = null;
    let allActivities = [];
    let scopedStudents = [];
    let filterRange = null;

    const init = async () => {
        currentUser = Auth.requireAuth(['HOD', 'Administrator']);
        if (!currentUser) return;

        updateProfileUI();
        await loadAnalytics();
    };

    const updateProfileUI = () => {
        document.querySelectorAll('.hod-name').forEach(el => el.textContent = currentUser.name);
        document.querySelectorAll('.hod-dept').forEach(el => el.textContent = currentUser.department || 'Computer Science and Engineering');
    };

    const loadAnalytics = async () => {
        const users = await StorageEngine.getAll('users');
        allActivities = await StorageEngine.getAll('activities');
        const departments = await StorageEngine.getAll('departments');
        let students = users.filter(u => u.role === 'Student');

        // HODs see only their own department; administrators see all.
        if (currentUser.role === 'HOD' && currentUser.department) {
            students = students.filter(s => s.department === currentUser.department);
        }
        scopedStudents = students;

        renderAll();
    };

    const renderAll = () => {
        const activities = applyRange(allActivities);
        renderDepartmentRankings(scopedStudents, activities);
        renderCharts(activities);
        renderAdvancedAnalytics(activities);
        renderHodFeed();
        updateFilterStatus();
    };

    /* ===== Date-range filter ===== */
    const applyRange = (activities) => {
        if (!filterRange) return activities;
        const from = filterRange.from ? filterRange.from.replace(/-/g, '') : null;
        const to = filterRange.to ? filterRange.to.replace(/-/g, '') : null;
        return activities.filter(a => {
            if (!a.date) return true;
            const d = String(a.date).replace(/-/g, '');
            if (from && d < from) return false;
            if (to && d > to) return false;
            return true;
        });
    };

    const applyDateFilter = () => {
        const from = document.getElementById('hod-filter-from');
        const to = document.getElementById('hod-filter-to');
        filterRange = {
            from: from && from.value ? from.value : null,
            to: to && to.value ? to.value : null
        };
        if (!filterRange.from && !filterRange.to) {
            filterRange = null;
        }
        renderAll();
        Notifications.success('Analytics filter applied.');
    };

    const resetDateFilter = () => {
        filterRange = null;
        const from = document.getElementById('hod-filter-from');
        const to = document.getElementById('hod-filter-to');
        if (from) from.value = '';
        if (to) to.value = '';
        renderAll();
        Notifications.info('Date filter cleared.');
    };

    const updateFilterStatus = () => {
        const el = document.getElementById('hod-filter-status');
        if (!el) return;
        if (!filterRange || (!filterRange.from && !filterRange.to)) {
            el.textContent = 'Showing all activities.';
        } else {
            el.textContent = `Filtering: ${filterRange.from || 'start'} → ${filterRange.to || 'today'} · ${applyRange(allActivities).length} activities`;
        }
    };

    const renderDepartmentRankings = (students, activities) => {
        const tbody = document.getElementById('hod-leaderboard-tbody');
        if (!tbody) return;

        const rankedStudents = students.map(s => {
            const studentActs = activities.filter(a => a.studentId === s.id || a.registerNo === s.registerNo);
            const xp = Utils.calculateXP(studentActs);
            return { ...s, xp, activityCount: studentActs.length };
        }).sort((a, b) => b.xp - a.xp);

        if (!rankedStudents.length) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;" class="text-muted">No students in this department yet.</td></tr>`;
            return;
        }

        tbody.innerHTML = rankedStudents.map((s, index) => {
            const rankClass = index === 0 ? 'rank-1' : index === 1 ? 'rank-2' : index === 2 ? 'rank-3' : 'rank-other';
            return `
                <tr>
                    <td><div class="rank-badge ${rankClass}">${index + 1}</div></td>
                    <td><strong>${Utils.escapeHtml(s.name)}</strong><div style="font-size:0.75rem;" class="text-muted">${Utils.escapeHtml(s.registerNo || '')}</div></td>
                    <td>${Utils.escapeHtml(s.department || '')}</td>
                    <td><strong>${s.cgpa || 'N/A'}</strong></td>
                    <td>${s.activityCount} Submissions</td>
                    <td><strong class="text-primary">${s.xp} XP</strong></td>
                </tr>
            `;
        }).join('');
    };

    const renderCharts = (activities) => {
        // Render Canvas bar chart for category breakdown
        const categories = ['Hackathon', 'Workshop', 'Internship', 'Research Paper', 'Sports', 'MOOC'];
        const categoryCounts = categories.map(cat => activities.filter(a => a.category === cat).length);
        AnalyticsEngine.drawBarChart('hod-category-chart', categories, categoryCounts);

        // Render Canvas donut chart for levels breakdown
        const levels = ['College', 'District', 'State', 'National', 'International'];
        const levelCounts = levels.map(lvl => activities.filter(a => a.level === lvl).length);
        AnalyticsEngine.drawDonutChart('hod-level-chart', levels, levelCounts);
    };

    const renderAdvancedAnalytics = (activities) => {
        // Monthly submission trend (last 6 active months in the dataset)
        const monthCounts = {};
        activities.forEach(a => {
            if (!a.date) return;
            const prefix = a.date.substring(0, 7);
            monthCounts[prefix] = (monthCounts[prefix] || 0) + 1;
        });
        const sortedMonths = Object.keys(monthCounts).sort().slice(-6);
        const monthLabels = sortedMonths.map(p => {
            const [y, m] = p.split('-').map(Number);
            return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short' });
        });
        const trendCounts = sortedMonths.map(p => monthCounts[p]);
        AnalyticsEngine.drawLineChart('hod-trend-chart', monthLabels, trendCounts);

        // Verification status breakdown
        const statusLabels = ['Approved', 'Pending', 'Rejected'];
        const statusCounts = statusLabels.map(s => activities.filter(a => a.status === s).length);
        AnalyticsEngine.drawDonutChart('hod-status-chart', statusLabels, statusCounts);

        // Department-wise approved XP
        const deptMap = {};
        activities.filter(a => a.status === 'Approved').forEach(a => {
            const dept = a.department || 'Unassigned';
            deptMap[dept] = (deptMap[dept] || 0) + (Number(a.points) || 10);
        });
        const entries = Object.entries(deptMap).sort((a, b) => b[1] - a[1]);
        const shortDept = (name) => (name || '').replace('Computer Science and Engineering', 'CSE').replace('Information Technology', 'IT');
        AnalyticsEngine.drawBarChart(
            'hod-dept-chart',
            entries.map(e => shortDept(e[0])),
            entries.map(e => e[1])
        );
    };

    const renderHodFeed = async () => {
        const container = document.getElementById('hod-feed-container');
        if (!container) return;
        const items = await FeedService.getLatest(8);
        FeedService.renderFeed(container, items);
    };

    const printReport = () => {
        const reportBody = document.getElementById('hod-report-body');
        if (!reportBody) return;
        reportBody.innerHTML = `
            <h2>CampusPulse Department Analytics Report</h2>
            <p>Generated by ${Utils.escapeHtml(currentUser.name)} (${Utils.escapeHtml(currentUser.role)}) · ${new Date().toLocaleString()}</p>
            <p><strong>Scope:</strong> ${currentUser.role === 'HOD' ? Utils.escapeHtml(currentUser.department) : 'All Departments'}</p>
            <h3>Top Performers</h3>
            <table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse; width:100%;">
                <thead><tr><th>#</th><th>Name</th><th>Dept</th><th>CGPA</th><th>Submissions</th><th>XP</th></tr></thead>
                <tbody>${Array.from(document.querySelectorAll('#hod-leaderboard-tbody tr')).map((tr, i) => {
                    const tds = tr.querySelectorAll('td');
                    return `<tr><td>${i + 1}</td><td>${tds[1] ? tds[1].innerText.split('\n')[0] : ''}</td><td>${tds[2] ? tds[2].innerText : ''}</td><td>${tds[3] ? tds[3].innerText : ''}</td><td>${tds[4] ? tds[4].innerText : ''}</td><td>${tds[5] ? tds[5].innerText : ''}</td></tr>`;
                }).join('')}</tbody>
            </table>
            <p style="margin-top:1rem; font-size:0.8rem; color:#666;">CampusPulse · Student Achievement Platform</p>
        `;
        window.print();
        reportBody.innerHTML = '';
    };

    return {
        init,
        printReport,
        applyDateFilter,
        resetDateFilter
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('hod.html')) {
        HODModule.init();
    }
});
