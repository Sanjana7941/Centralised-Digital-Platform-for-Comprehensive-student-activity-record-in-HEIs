/**
 * Digital Portfolio & CV Printable Generator
 */
const PortfolioModule = (() => {
    let student = null;

    const init = async () => {
        const urlParams = new URLSearchParams(window.location.search);
        const studentId = urlParams.get('studentId');

        const users = await StorageEngine.getAll('users');
        if (studentId) {
            student = users.find(u => u.id === studentId);
        }

        if (!student) {
            const currentUser = Auth.getCurrentUser();
            student = (currentUser && currentUser.role === 'Student') ? currentUser : users.find(u => u.role === 'Student');
        }

        if (!student) {
            student = {
                name: 'Aarav Sharma',
                registerNo: '312321104001',
                department: 'Computer Science and Engineering',
                cgpa: 8.92,
                email: 'aarav.sharma@campuspulse.edu',
                skills: ['JavaScript', 'Python', 'React', 'Node.js'],
                github: 'https://github.com/aarav-sharma',
                linkedin: 'https://linkedin.com/in/aarav-sharma'
            };
        }

        const activities = await StorageEngine.getAll('activities');
        const studentActs = activities.filter(a => a.studentId === student.id || a.registerNo === student.registerNo);

        renderPortfolio(student, studentActs);
    };

    const renderPortfolio = (s, activities) => {
        const approvedActs = activities.filter(a => a.status === 'Approved');
        const xp = Utils.calculateXP(approvedActs);
        const badges = Utils.getBadgesForStudent(approvedActs);

        document.querySelectorAll('.pf-name').forEach(el => el.textContent = s.name);
        document.querySelectorAll('.pf-regno').forEach(el => el.textContent = s.registerNo || 'N/A');
        document.querySelectorAll('.pf-dept').forEach(el => el.textContent = s.department || 'N/A');
        document.querySelectorAll('.pf-cgpa').forEach(el => el.textContent = s.cgpa || '8.5');
        document.querySelectorAll('.pf-email').forEach(el => el.textContent = s.email || 'student@campuspulse.edu');
        document.querySelectorAll('.pf-xp').forEach(el => el.textContent = `${xp} XP`);

        // Skills Badges
        const skillsEl = document.getElementById('pf-skills-container');
        if (skillsEl) {
            skillsEl.innerHTML = (s.skills || ['JavaScript', 'Python', 'React']).map(sk => `<span class="badge badge-info">${Utils.escapeHtml(sk)}</span>`).join(' ');
        }

        // Achievement Badges
        const badgesEl = document.getElementById('pf-badges-container');
        if (badgesEl) {
            badgesEl.innerHTML = badges.map(b => `
                <div style="display:flex; align-items:center; gap:0.4rem; background:var(--primary-light); padding:0.35rem 0.65rem; border-radius:var(--radius-full); font-size:0.8rem; font-weight:600; color:var(--primary);" title="${Utils.escapeHtml(b.desc)}">
                    <span>${b.icon}</span> ${Utils.escapeHtml(b.name)}
                </div>
            `).join('');
        }

        // Level summary
        const lvlEl = document.getElementById('pf-level');
        if (lvlEl) {
            const lvl = Utils.getLevel(xp);
            lvlEl.textContent = `Level ${lvl.level} · ${lvl.title}`;
        }

        // Verified Activities Timeline
        const timelineEl = document.getElementById('pf-activities-timeline');
        if (timelineEl) {
            if (approvedActs.length === 0) {
                timelineEl.innerHTML = `<p class="text-muted">No verified activities recorded yet.</p>`;
            } else {
                timelineEl.innerHTML = approvedActs.map(a => `
                    <div style="border-left:3px solid var(--primary); padding-left:1rem; margin-bottom:1.25rem;">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <h4 style="font-size:1rem; margin:0;">${Utils.escapeHtml(a.title)}</h4>
                            <span class="badge badge-success">${Utils.escapeHtml(a.level)}</span>
                        </div>
                        <div style="font-size:0.8rem; color:var(--text-muted);">${Utils.escapeHtml(a.category)} • Organised by ${Utils.escapeHtml(a.organizer)} (${Utils.formatDate(a.date)})</div>
                        <p style="font-size:0.85rem; margin-top:0.35rem;">${Utils.escapeHtml(a.description) || 'Verified institutional activity.'}</p>
                    </div>
                `).join('');
            }
        }
    };

    return {
        init
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('portfolio.html')) {
        PortfolioModule.init();
    }
});
