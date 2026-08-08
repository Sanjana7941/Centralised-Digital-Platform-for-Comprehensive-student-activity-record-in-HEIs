/**
 * General Utilities & Helper Functions
 */
const Utils = (() => {
    // Format Date
    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        return new Date(dateString).toLocaleDateString(undefined, options);
    };

    // Format Date (timestamp-aware)
    const fmtDate = (ts) => {
        if (!ts) return 'N/A';
        const d = typeof ts === 'number' ? new Date(ts) : new Date(ts);
        if (isNaN(d.getTime())) return 'N/A';
        return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    };

    // Relative "time ago" string
    const timeAgo = (ts) => {
        if (!ts) return '';
        const d = typeof ts === 'number' ? new Date(ts) : new Date(ts);
        if (isNaN(d.getTime())) return '';
        const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
        if (seconds < 60) return 'just now';
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        const days = Math.floor(hours / 24);
        if (days < 7) return `${days}d ago`;
        const weeks = Math.floor(days / 7);
        if (weeks < 5) return `${weeks}w ago`;
        return fmtDate(d);
    };

    // Calculate XP Points
    const calculateXP = (activities) => {
        if (!Array.isArray(activities)) return 0;
        return activities
            .filter(a => a.status === 'Approved')
            .reduce((sum, a) => sum + (Number(a.points) || 10), 0);
    };

    // Calculate Placement Score
    const calculatePlacementScore = (student, activities) => {
        let score = 0;
        const cgpa = Number(student.cgpa || 0);
        score += (cgpa / 10) * 40; // Max 40 pts from CGPA

        const approved = (activities || []).filter(a => a.status === 'Approved');
        score += Math.min(approved.length * 5, 30); // Max 30 pts from verified activities

        const internships = approved.filter(a => a.category === 'Internship');
        score += Math.min(internships.length * 10, 15); // Max 15 pts from internships

        if (student.github) score += 5;
        if (student.linkedin) score += 5;
        if ((student.skills || []).length > 3) score += 5;

        return Math.min(Math.round(score), 100);
    };

    // CSV Exporter
    const exportToCSV = (filename, rows) => {
        if (!rows || !rows.length) return;
        const separator = ',';
        const keys = Object.keys(rows[0]);
        const csvContent =
            keys.join(separator) +
            '\n' +
            rows.map(row => {
                return keys.map(k => {
                    let cell = row[k] === null || row[k] === undefined ? '' : row[k];
                    cell = cell instanceof Date ? cell.toLocaleString() : cell.toString();
                    cell = cell.replace(/"/g, '""');
                    if (cell.search(/("|,|\n)/g) >= 0) {
                        cell = `"${cell}"`;
                    }
                    return cell;
                }).join(separator);
            }).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // JSON Exporter
    const exportToJSON = (filename, data) => {
        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Escape HTML to prevent XSS in dynamically injected content
    const escapeHtml = (str) => {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    };

    // ---- Security: password hashing -------------------------------------------
    const SALT = 'campuspulse2026';

    const hashPassword = async (password, salt = SALT) => {
        const data = `${salt}:${password}`;
        if (typeof crypto !== 'undefined' && crypto.subtle) {
            const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
            return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
        }
        // Non-secure-context fallback (FNV-1a)
        let h = 0x811c9dc5;
        for (let i = 0; i < data.length; i++) {
            h ^= data.charCodeAt(i);
            h = Math.imul(h, 0x01000193) >>> 0;
        }
        return 'fnv_' + h.toString(16);
    };

    const DEFAULT_PASSWORD_HASH = 'd35229e4cdb22a4befd764e18700230b51dc9909d64506c2fdf27e66bc5b6fea';

    const verifyPassword = async (password, storedHash) => {
        if (!storedHash) return true; // legacy accounts auto-accept
        const hash = await hashPassword(password);
        return hash === storedHash;
    };

    // ---- Gamification: levels ---------------------------------------------------
    const getLevel = (xp) => {
        const level = Math.floor(xp / 100) + 1;
        const titles = ['Rookie', 'Explorer', 'Achiever', 'Star', 'Champion', 'Master', 'Grandmaster', 'Legend'];
        const title = titles[Math.min(level - 1, titles.length - 1)];
        const intoLevel = xp % 100;
        return { level, title, progress: intoLevel, remaining: 100 - intoLevel, next: 100 - intoLevel };
    };

    // ---- Pagination helper -------------------------------------------------------
    const paginate = (items, page = 1, perPage = 10) => {
        const list = Array.isArray(items) ? items : [];
        const total = list.length;
        const pages = Math.max(1, Math.ceil(total / perPage));
        const current = Math.min(Math.max(1, page), pages);
        return {
            items: list.slice((current - 1) * perPage, current * perPage),
            total,
            pages,
            current
        };
    };

    const renderPagination = (container, state, onChange) => {
        if (!container) return;
        if (state.pages <= 1) {
            container.innerHTML = '';
            return;
        }
        const btn = (label, page, disabled = false, active = false) =>
            `<button class="btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}" style="margin-right:0.35rem;" ${disabled ? 'disabled' : ''} onclick="(${onChange})(${page})">${label}</button>`;
        let html = btn('‹ Prev', state.current - 1, state.current === 1);
        for (let i = 1; i <= state.pages; i++) {
            if (state.pages > 7 && i > 2 && i < state.pages - 1 && Math.abs(i - state.current) > 1) {
                if (Math.abs(i - state.current) === 2) html += '<span style="margin-right:0.35rem;">…</span>';
                continue;
            }
            html += btn(i, i, false, i === state.current);
        }
        html += btn('Next ›', state.current + 1, state.current === state.pages);
        container.innerHTML = html;
    };

    // Show a certificate preview modal for image data URLs
    const showCertificateModal = (dataUrl, name = 'Certificate') => {
        const existing = document.getElementById('certificate-viewer-modal');
        if (existing) existing.remove();

        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay active';
        overlay.id = 'certificate-viewer-modal';
        overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

        overlay.innerHTML = `
            <div class="modal-content" style="max-width:520px;">
                <div class="modal-header">
                    <h3 style="margin:0;">${escapeHtml(name)}</h3>
                    <button class="modal-close" type="button">&times;</button>
                </div>
                <img src="${dataUrl}" alt="Certificate preview" style="width:100%; border-radius:var(--radius-md); border:1px solid var(--border-color);" />
                <div style="display:flex; gap:0.75rem; margin-top:1rem;">
                    <a class="btn btn-primary" style="flex:1; justify-content:center;" href="${dataUrl}" download="${escapeHtml(name)}">Download</a>
                    <button class="btn btn-outline" style="flex:1; justify-content:center;" type="button" onclick="document.getElementById('certificate-viewer-modal').remove()">Close</button>
                </div>
            </div>
        `;
        overlay.querySelector('.modal-close').onclick = () => overlay.remove();
        document.body.appendChild(overlay);
    };

    // Generate Badges List based on Student activities
    const getBadgesForStudent = (activities) => {
        const approved = (activities || []).filter(a => a.status === 'Approved');
        const badges = [];

        if (approved.length >= 1) {
            badges.push({ name: 'First Step', icon: '🌟', desc: 'Verified 1st Activity' });
        }
        if (approved.filter(a => a.category === 'Hackathon').length >= 1) {
            badges.push({ name: 'Hackathon Warrior', icon: '💻', desc: 'Participated in Hackathon' });
        }
        if (approved.filter(a => a.category === 'Research Paper' || a.category === 'Patent').length >= 1) {
            badges.push({ name: 'Innovation Scholar', icon: '🔬', desc: 'Published Research/Patent' });
        }
        if (approved.filter(a => a.level === 'International').length >= 1) {
            badges.push({ name: 'Global Achiever', icon: '🌐', desc: 'International Level Activity' });
        }
        if (approved.length >= 5) {
            badges.push({ name: 'High Flyer', icon: '🚀', desc: 'Verified 5+ Activities' });
        }
        if (approved.length >= 10) {
            badges.push({ name: 'Campus Legend', icon: '👑', desc: 'Verified 10+ Activities' });
        }
        if (approved.filter(a => a.category === 'Internship').length >= 1) {
            badges.push({ name: 'Industry Explorer', icon: '💼', desc: 'Completed an Internship' });
        }
        if (approved.filter(a => a.category === 'Sports').length >= 1) {
            badges.push({ name: 'Sports Spirit', icon: '🏅', desc: 'Represented in Sports' });
        }
        if (approved.filter(a => a.category === 'NSS' || a.category === 'NCC').length >= 1) {
            badges.push({ name: 'Community Hero', icon: '🤝', desc: 'Social Outreach (NSS/NCC)' });
        }
        if (approved.filter(a => a.category === 'MOOC' || a.category === 'Workshop').length >= 2) {
            badges.push({ name: 'Lifelong Learner', icon: '📚', desc: '2+ MOOCs / Workshops' });
        }
        if (approved.filter(a => a.category === 'Cultural').length >= 1) {
            badges.push({ name: 'Creative Soul', icon: '🎭', desc: 'Performed in Cultural Arts' });
        }
        return badges;
    };

    return {
        formatDate,
        fmtDate,
        timeAgo,
        calculateXP,
        calculatePlacementScore,
        exportToCSV,
        exportToJSON,
        escapeHtml,
        showCertificateModal,
        getBadgesForStudent,
        hashPassword,
        verifyPassword,
        getLevel,
        paginate,
        renderPagination,
        DEFAULT_PASSWORD_HASH
    };
})();
