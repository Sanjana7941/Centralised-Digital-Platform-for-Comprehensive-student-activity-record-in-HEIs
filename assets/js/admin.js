/**
 * Administrator Module - User Management & Audit Logs
 */
const AdminModule = (() => {
    let currentUser = null;

    const init = async () => {
        currentUser = Auth.requireAuth(['Administrator']);
        if (!currentUser) return;

        await loadAdminData();
    };

    const loadAdminData = async () => {
        const users = await StorageEngine.getAll('users');
        const activities = await StorageEngine.getAll('activities');
        const departments = await StorageEngine.getAll('departments');

        renderUserTable(users);
        renderMetrics(users, activities, departments);
        await renderAuditLogs();
        setupUserModal();
    };

    const setupUserModal = () => {
        const closeBtn = document.getElementById('admin-user-modal-close');
        if (closeBtn) closeBtn.addEventListener('click', closeUserModal);

        const overlay = document.getElementById('admin-user-modal');
        if (overlay) {
            overlay.addEventListener('click', (e) => { if (e.target === overlay) closeUserModal(); });
        }

        const roleSelect = document.getElementById('admin-user-role');
        if (roleSelect) {
            roleSelect.addEventListener('change', () => {
                const cgpaGroup = document.getElementById('admin-user-cgpa-group');
                if (cgpaGroup) cgpaGroup.style.display = roleSelect.value === 'Student' ? '' : 'none';
            });
        }

        const form = document.getElementById('admin-user-form');
        if (form) form.addEventListener('submit', saveUser);

        // Populate department dropdown dynamically from store
        StorageEngine.getAll('departments').then(depts => {
            const deptSelect = document.getElementById('admin-user-dept');
            if (deptSelect && depts.length > 0) {
                deptSelect.innerHTML = depts.map(d => `<option value="${Utils.escapeHtml(d.name)}">${Utils.escapeHtml(d.name)}</option>`).join('');
            }
        });
    };

    const renderMetrics = (users, activities, departments) => {
        const totalUsersEl = document.getElementById('admin-total-users');
        const totalActivitiesEl = document.getElementById('admin-total-activities');
        const totalDeptsEl = document.getElementById('admin-total-depts');

        if (totalUsersEl) totalUsersEl.textContent = users.length;
        if (totalActivitiesEl) totalActivitiesEl.textContent = activities.length;
        if (totalDeptsEl) totalDeptsEl.textContent = departments.length;
    };

    const renderUserTable = (users) => {
        const tbody = document.getElementById('admin-users-tbody');
        if (!tbody) return;

        tbody.innerHTML = users.map(u => `
            <tr>
                <td><strong>${Utils.escapeHtml(u.name)}</strong><div style="font-size:0.75rem;" class="text-muted">${Utils.escapeHtml(u.email)}</div></td>
                <td><span class="badge badge-info">${Utils.escapeHtml(u.role)}</span></td>
                <td>${Utils.escapeHtml(u.department || 'N/A')}</td>
                <td>${Utils.escapeHtml(u.registerNo || 'N/A')}</td>
                <td><span class="badge badge-success">Active</span></td>
                <td>
                    <button class="btn btn-sm btn-outline" onclick="AdminModule.editUser('${u.id}')">Edit</button>
                    <button class="btn btn-sm btn-outline" onclick="AdminModule.resetPassword('${u.id}')">Reset Pass</button>
                    <button class="btn btn-sm btn-danger" onclick="AdminModule.deleteUser('${u.id}')">Delete</button>
                </td>
            </tr>
        `).join('');
    };

    const renderAuditLogs = async () => {
        const container = document.getElementById('admin-audit-logs');
        if (!container) return;

        const logs = (typeof AuditService !== 'undefined') ? await AuditService.getAll() : [];
        logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        if (logs.length === 0) {
            container.innerHTML = `<div class="text-muted" style="padding:0.5rem 0; font-size:0.85rem;">No audit events recorded yet.</div>`;
            return;
        }

        const top = logs.slice(0, 12);

        container.innerHTML = top.map(l => `
            <div style="display:flex; justify-content:space-between; gap:1rem; padding:0.65rem 0; border-bottom:1px solid var(--border-color); font-size:0.85rem;">
                <div style="min-width:0;">
                    <strong>${Utils.escapeHtml(l.actorName || 'System')}</strong>
                    <span class="text-muted"> · ${Utils.escapeHtml(l.actorRole || '')}</span>
                    <div style="font-size:0.8rem;">${Utils.escapeHtml(l.detail || l.action)}</div>
                </div>
                <div class="text-muted" style="font-size:0.75rem; white-space:nowrap;">${Utils.timeAgo(l.timestamp)}</div>
            </div>
        `).join('');
    };

    const resetPassword = async (id) => {
        const users = await StorageEngine.getAll('users');
        const user = users.find(u => u.id === id);
        if (!user) return;

        const newPassword = prompt(`Enter new password for ${user.name}:`);
        if (!newPassword) return;
        if (newPassword.length < 6) {
            Notifications.warning('Password must be at least 6 characters.');
            return;
        }

        await StorageEngine.save('users', { ...user, passwordHash: await Utils.hashPassword(newPassword) });

        if (typeof AuditService !== 'undefined') {
            await AuditService.record({
                action: 'PASSWORD_RESET',
                actor: currentUser.id,
                actorName: currentUser.name,
                actorRole: currentUser.role,
                detail: `Reset password for ${user.name} (${user.email})`
            });
        }

        Notifications.success(`Password reset for ${user.name}.`);
    };

    const openUserModal = (user = null) => {
        const modal = document.getElementById('admin-user-modal');
        if (!modal) return;

        document.getElementById('admin-user-form').reset();
        document.getElementById('admin-user-id').value = user ? user.id : '';
        document.getElementById('admin-user-modal-title').textContent = user ? 'Edit User' : 'Add New User';

        if (user) {
            document.getElementById('admin-user-name').value = user.name || '';
            document.getElementById('admin-user-email').value = user.email || '';
            document.getElementById('admin-user-role').value = user.role || 'Student';
            document.getElementById('admin-user-dept').value = user.department || '';
            document.getElementById('admin-user-regno').value = user.registerNo || '';
            document.getElementById('admin-user-cgpa').value = user.cgpa || '';
            document.getElementById('admin-user-skills').value = (user.skills || []).join(', ');
        }

        const roleSelect = document.getElementById('admin-user-role');
        const cgpaGroup = document.getElementById('admin-user-cgpa-group');
        if (cgpaGroup && roleSelect) cgpaGroup.style.display = roleSelect.value === 'Student' ? '' : 'none';

        modal.classList.add('active');
    };

    const closeUserModal = () => {
        const modal = document.getElementById('admin-user-modal');
        if (modal) modal.classList.remove('active');
    };

    const saveUser = async (e) => {
        e.preventDefault();

        const id = document.getElementById('admin-user-id').value;
        const name = document.getElementById('admin-user-name').value.trim();
        const email = document.getElementById('admin-user-email').value.trim();
        const role = document.getElementById('admin-user-role').value;
        const department = document.getElementById('admin-user-dept').value;
        const registerNo = document.getElementById('admin-user-regno').value.trim();
        const cgpa = document.getElementById('admin-user-cgpa').value;
        const skillsRaw = document.getElementById('admin-user-skills').value;
        const password = document.getElementById('admin-user-password').value;

        if (!name || !email) {
            Notifications.warning('Name and email are required.');
            return;
        }

        const existing = id ? (await StorageEngine.getAll('users')).find(u => u.id === id) : null;

        if (!existing && !password) {
            Notifications.warning('A password is required for new accounts.');
            return;
        }
        if (password && password.length < 6) {
            Notifications.warning('Password must be at least 6 characters.');
            return;
        }

        const userData = {
            id: id || undefined,
            name,
            email,
            role,
            department,
            registerNo: registerNo || undefined,
            cgpa: cgpa ? Number(cgpa) : undefined,
            skills: skillsRaw ? skillsRaw.split(',').map(s => s.trim()).filter(Boolean) : undefined
        };

        if (password) {
            userData.passwordHash = await Utils.hashPassword(password);
        } else if (existing && existing.passwordHash) {
            userData.passwordHash = existing.passwordHash;
        } else {
            userData.passwordHash = Utils.DEFAULT_PASSWORD_HASH;
        }

        await StorageEngine.save('users', userData);
        Notifications.success(id ? 'User updated successfully.' : 'New user account created.');
        closeUserModal();

        if (typeof AuditService !== 'undefined') {
            await AuditService.record({
                action: id ? 'USER_UPDATED' : 'USER_CREATED',
                actor: currentUser.id,
                actorName: currentUser.name,
                actorRole: currentUser.role,
                detail: `${id ? 'Updated' : 'Created'} ${role} account: ${name} (${email})`
            });
        }

        if (!id) {
            await NotificationCenter.create({
                userId: userData.id,
                type: 'info',
                title: 'Account Created',
                message: `Welcome to CampusPulse, ${name}! Your ${role} account is active.`
            });
        }

        await loadAdminData();
    };

    const editUser = (id) => {
        StorageEngine.getAll('users').then(users => {
            const user = users.find(u => u.id === id);
            if (user) openUserModal(user);
        });
    };

    const deleteUser = async (id) => {
        if (confirm('Are you sure you want to delete this user?')) {
            const user = (await StorageEngine.getAll('users')).find(u => u.id === id);
            await StorageEngine.deleteById('users', id);
            if (typeof AuditService !== 'undefined') {
                await AuditService.record({
                    action: 'USER_DELETED',
                    actor: currentUser.id,
                    actorName: currentUser.name,
                    actorRole: currentUser.role,
                    detail: `Deleted ${user ? user.role : 'user'} account: ${user ? user.name : id}`
                });
            }
            Notifications.success('User deleted.');
            await loadAdminData();
        }
    };

    return {
        init,
        resetPassword,
        deleteUser,
        openUserModal,
        closeUserModal,
        editUser
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('admin.html')) {
        AdminModule.init();
    }
});
