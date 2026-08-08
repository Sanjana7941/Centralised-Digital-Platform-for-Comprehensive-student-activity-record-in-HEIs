/**
 * Auth Module - CampusPulse Role-Based Authentication & Session Control
 * Sessions carry an expiry + token; passwords are verified as SHA-256 hashes.
 */
const Auth = (() => {
    const SESSION_KEY = 'cp_session';
    const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

    const readSession = () => {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) return null;
        try { return JSON.parse(raw); } catch (e) { return null; }
    };

    const isSessionValid = () => {
        const s = readSession();
        if (!s || !s.user) return false;
        if (!s.expiresAt) return true;
        return Date.now() < s.expiresAt;
    };

    const getCurrentUser = () => {
        const s = readSession();
        return s && isSessionValid() ? s.user : null;
    };

    const setCurrentUser = (user) => {
        const s = readSession() || {};
        s.user = user;
        s.expiresAt = Date.now() + SESSION_TTL_MS;
        if (!s.token) s.token = 'tok_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    };

    const getSession = () => {
        const s = readSession();
        return s && isSessionValid() ? s : null;
    };

    const logout = () => {
        localStorage.removeItem(SESSION_KEY);
        window.location.href = 'login.html';
    };

    const login = async (email, password, role) => {
        const users = await StorageEngine.getAll('users');
        const user = users.find(u =>
            u.email.toLowerCase() === email.toLowerCase() &&
            (role ? u.role === role : true)
        );

        if (!user) {
            throw new Error('User not found or invalid role selection.');
        }

        const ok = await Utils.verifyPassword(password, user.passwordHash);
        if (!ok) {
            await AuditService.record({
                action: 'LOGIN_FAILED',
                actor: email,
                detail: 'Invalid password attempt'
            });
            throw new Error('Incorrect password. Hint: the demo password is "demo123".');
        }

        setCurrentUser(user);
        await AuditService.record({
            action: 'LOGIN',
            actor: user.email,
            actorName: user.name,
            actorRole: user.role,
            detail: 'User signed in'
        });
        return user;
    };

    const quickSwitchRole = async (targetRole) => {
        const users = await StorageEngine.getAll('users');
        let user = users.find(u => u.role === targetRole);

        if (!user) {
            user = {
                id: 'DEMO_' + targetRole.toUpperCase(),
                name: `Demo ${targetRole.toUpperCase()}`,
                email: `${targetRole.toLowerCase()}@campuspulse.edu`,
                role: targetRole,
                department: 'Computer Science and Engineering',
                registerNo: targetRole === 'Student' ? '312321104001' : 'FAC101'
            };
            await StorageEngine.save('users', user);
        }

        setCurrentUser(user);
        Notifications.success(`Switched to ${targetRole} role.`, 'Role Switch');

        setTimeout(() => {
            redirectToRoleDashboard(targetRole);
        }, 500);
    };

    const redirectToRoleDashboard = (role) => {
        switch (role) {
            case 'Student': window.location.href = 'student.html'; break;
            case 'Faculty': window.location.href = 'faculty.html'; break;
            case 'HOD': window.location.href = 'hod.html'; break;
            case 'Placement Officer': window.location.href = 'placement.html'; break;
            case 'Administrator': window.location.href = 'admin.html'; break;
            default: window.location.href = 'dashboard.html'; break;
        }
    };

    const requireAuth = (allowedRoles = []) => {
        if (!isSessionValid()) {
            logout();
            return null;
        }
        const user = getCurrentUser();
        if (!user) {
            window.location.href = 'login.html';
            return null;
        }
        if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
            Notifications.warning('Unauthorized page access. Redirecting...');
            redirectToRoleDashboard(user.role);
            return null;
        }
        return user;
    };

    return {
        getCurrentUser,
        setCurrentUser,
        getSession,
        isSessionValid,
        login,
        logout,
        quickSwitchRole,
        redirectToRoleDashboard,
        requireAuth
    };
})();
