/**
 * Main Application Initializer & Data Seeder (CampusPulse)
 */
const App = (() => {
    const init = async () => {
        try {
            await StorageEngine.initDB();
            await seedDemoDataIfNeeded();
            setupGlobalEventListeners();
            Core.bus.emit('app:ready');
        } catch (e) {
            console.error('App initialization error:', e);
        }
    };

    const ensurePasswordHashes = async (users) => {
        const out = [];
        for (const u of users) {
            if (!u.passwordHash) {
                u.passwordHash = Utils.DEFAULT_PASSWORD_HASH;
            }
            out.push(u);
        }
        return out;
    };

    const seedDemoDataIfNeeded = async () => {
        const users = await StorageEngine.getAll('users');
        if (users && users.length > 0) {
            return; // Data already seeded
        }

        console.log('Seeding initial CampusPulse dataset...');

        try {
            const resp = await fetch('assets/data/sample-data.json');
            if (resp.ok) {
                const data = await resp.json();
                if (data.users) await StorageEngine.bulkSave('users', await ensurePasswordHashes(data.users));
                if (data.departments) await StorageEngine.bulkSave('departments', data.departments);
                if (data.activities) await StorageEngine.bulkSave('activities', data.activities);
                if (data.clubs) await StorageEngine.bulkSave('clubs', data.clubs);
                if (data.events) await StorageEngine.bulkSave('events', data.events);
                if (data.announcements) await StorageEngine.bulkSave('announcements', data.announcements);
                if (data.jobs) await StorageEngine.bulkSave('jobs', data.jobs);
            }
        } catch (err) {
            console.warn('Could not fetch sample-data.json, seeding fallback data programmatically.', err);
            const defaultUsers = await ensurePasswordHashes([
                { id: 'STU101', name: 'Aarav Sharma', email: 'aarav.sharma@campuspulse.edu', role: 'Student', department: 'Computer Science and Engineering', registerNo: '312321104001', cgpa: 8.92, attendance: 94, skills: ['JavaScript', 'Python', 'React'], github: 'https://github.com/aarav', linkedin: 'https://linkedin.com/in/aarav' },
                { id: 'FAC201', name: 'Dr. K. Ramanathan', email: 'faculty@campuspulse.edu', role: 'Faculty', department: 'Computer Science and Engineering' },
                { id: 'HOD301', name: 'Dr. Sunita Deshmukh', email: 'hod@campuspulse.edu', role: 'HOD', department: 'Computer Science and Engineering' },
                { id: 'PLC401', name: 'Vikram Malhotra', email: 'placement@campuspulse.edu', role: 'Placement Officer', department: 'Training and Placement Cell' },
                { id: 'ADM501', name: 'Administrator', email: 'admin@campuspulse.edu', role: 'Administrator', department: 'Institutional Administration' }
            ]);
            await StorageEngine.bulkSave('users', defaultUsers);
        }
    };

    const setupGlobalEventListeners = () => {
        document.querySelectorAll('.role-chip-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const role = e.target.closest('button').getAttribute('data-role');
                if (role) Auth.quickSwitchRole(role);
            });
        });

        const globalSearchInput = document.getElementById('global-search-input');
        if (globalSearchInput) {
            globalSearchInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    const query = globalSearchInput.value.trim();
                    if (!query) return;
                    const user = Auth.getCurrentUser();
                    const role = user ? user.role : 'Student';
                    const page = {
                        'Student': 'student.html',
                        'Faculty': 'faculty.html',
                        'HOD': 'hod.html',
                        'Placement Officer': 'placement.html',
                        'Administrator': 'admin.html'
                    }[role] || 'student.html';
                    window.location.href = `${page}?search=${encodeURIComponent(query)}`;
                }
            });
        }
    };

    return {
        init
    };
})();

document.addEventListener('DOMContentLoaded', App.init);
