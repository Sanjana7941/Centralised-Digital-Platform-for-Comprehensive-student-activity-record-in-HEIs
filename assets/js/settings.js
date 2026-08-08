/**
 * Settings Module - Student Profile & Skills Editor
 */
const SettingsModule = (() => {
    const init = async () => {
        const user = Auth.getCurrentUser();
        initApiKeyForm();
        if (!user) return;

        if (user.role === 'Student') {
            const card = document.getElementById('student-profile-card');
            if (card) {
                card.style.display = '';
                populateProfileForm(user);
            }

            const form = document.getElementById('profile-form');
            if (form) form.addEventListener('submit', (e) => saveProfile(e, user));
        }

        setupPasswordForm(user);
    };

    /* ===== Change Password ===== */
    const setupPasswordForm = (user) => {
        const form = document.getElementById('password-form');
        const newInput = document.getElementById('pw-new');

        if (newInput) {
            newInput.addEventListener('input', () => {
                const res = Validation.checkPasswordStrength(newInput.value);
                const label = document.getElementById('pw-strength-label');
                const bar = document.getElementById('pw-strength-bar');
                if (label) label.textContent = res.label;
                if (bar) {
                    bar.style.width = res.score + '%';
                    bar.style.background = res.color;
                }
            });
        }

        if (form) form.addEventListener('submit', (e) => changePassword(e, user));
    };

    const changePassword = async (e, user) => {
        e.preventDefault();

        const sessionUser = Auth.getCurrentUser();
        const target = sessionUser || user;
        if (!target || !target.passwordHash) {
            Notifications.danger('Unable to update password. Please log in again.');
            return;
        }

        const current = document.getElementById('pw-current').value;
        const next = document.getElementById('pw-new').value;
        const confirm = document.getElementById('pw-confirm').value;

        if (!(await Utils.verifyPassword(current, target.passwordHash))) {
            Notifications.danger('Current password is incorrect.');
            return;
        }
        if (next.length < 6) {
            Notifications.warning('New password must be at least 6 characters.');
            return;
        }
        if (next !== confirm) {
            Notifications.warning('New password and confirmation do not match.');
            return;
        }
        if (await Utils.verifyPassword(next, target.passwordHash)) {
            Notifications.warning('New password must be different from the current password.');
            return;
        }

        const updated = { ...target, passwordHash: await Utils.hashPassword(next) };
        await StorageEngine.save('users', updated);
        Auth.setCurrentUser(updated);

        if (typeof AuditService !== 'undefined') {
            await AuditService.record({
                action: 'PASSWORD_CHANGED',
                actor: target.id,
                actorName: target.name,
                actorRole: target.role,
                detail: 'User changed their own password'
            });
        }

        e.target.reset();
        const bar = document.getElementById('pw-strength-bar');
        const label = document.getElementById('pw-strength-label');
        if (bar) { bar.style.width = '0%'; bar.style.background = 'var(--border-color)'; }
        if (label) label.textContent = '—';
        Notifications.success('Password updated successfully.');
    };

    const populateProfileForm = (user) => {
        setVal('profile-skills', (user.skills || []).join(', '));
        setVal('profile-github', user.github || '');
        setVal('profile-linkedin', user.linkedin || '');
        setVal('profile-phone', user.phone || '');
        setVal('profile-guardian', user.guardian || '');
        setVal('profile-blood-group', user.bloodGroup || '');
        setVal('profile-semester', user.semester || '');
    };

    const setVal = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.value = value;
    };

    const saveProfile = async (e, user) => {
        e.preventDefault();

        const updated = { ...user };
        updated.skills = document.getElementById('profile-skills').value
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);
        updated.github = document.getElementById('profile-github').value.trim() || undefined;
        updated.linkedin = document.getElementById('profile-linkedin').value.trim() || undefined;
        updated.phone = document.getElementById('profile-phone').value.trim() || undefined;
        updated.guardian = document.getElementById('profile-guardian').value.trim() || undefined;
        updated.bloodGroup = document.getElementById('profile-blood-group').value.trim() || undefined;
        updated.semester = Number(document.getElementById('profile-semester').value) || undefined;

        await StorageEngine.save('users', updated);
        Auth.setCurrentUser(updated);

        await NotificationCenter.create({
            userId: updated.id,
            type: 'success',
            title: 'Profile Updated',
            message: 'Your skills and profile details were saved successfully.'
        });

        Notifications.success('Profile updated successfully. Placement score refreshed.');
    };

    const initApiKeyForm = () => {
        const input = document.getElementById('assistant-api-key');
        if (!input) return;
        const saved = typeof AssistantChat !== 'undefined' ? AssistantChat.getApiKey() : '';
        input.value = saved ? saved.replace(/^(.{6}).*(.{4})$/, '$1••••••••$2') : '';
        input.dataset.real = saved;
        updateKeyStatus();
        input.addEventListener('input', () => {
            if (input.dataset.real && input.value !== '••') {
                delete input.dataset.real;
            }
        });
    };

    const getKeyFromInput = () => {
        const input = document.getElementById('assistant-api-key');
        if (!input) return '';
        if (input.dataset.real) return input.dataset.real;
        return input.value.trim();
    };

    const updateKeyStatus = () => {
        const status = document.getElementById('assistant-key-status');
        if (!status) return;
        const key = getKeyFromInput();
        if (key) {
            status.innerHTML = 'Status: <span class="text-success">Live mode</span> — OpenAI answers enabled.';
        } else {
            status.innerHTML = 'Status: <span class="text-muted">Offline demo mode</span> — add a key to enable live answers.';
        }
    };

    const saveApiKey = () => {
        const key = getKeyFromInput();
        if (typeof AssistantChat === 'undefined') {
            Notifications.danger('Assistant module not loaded yet. Please reload the page.');
            return;
        }
        AssistantChat.setApiKey(key);
        const input = document.getElementById('assistant-api-key');
        if (key) {
            input.dataset.real = key;
            input.value = key.replace(/^(.{6}).*(.{4})$/, '$1••••••••$2');
        } else {
            delete input.dataset.real;
        }
        updateKeyStatus();
        Notifications.success(key ? 'OpenAI API key saved. Assistant is now live.' : 'API key removed. Assistant is back to demo mode.');
    };

    const clearApiKey = () => {
        if (typeof AssistantChat !== 'undefined') {
            AssistantChat.setApiKey('');
        }
        const input = document.getElementById('assistant-api-key');
        if (input) {
            input.value = '';
            delete input.dataset.real;
        }
        updateKeyStatus();
        Notifications.success('API key removed. Assistant is back to demo mode.');
    };

    return {
        init,
        saveApiKey,
        clearApiKey
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('settings.html')) {
        SettingsModule.init();
    }
});
