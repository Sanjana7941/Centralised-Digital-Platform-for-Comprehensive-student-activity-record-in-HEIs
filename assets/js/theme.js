/**
 * Theme Switcher Module (Light / Dark mode)
 */
const ThemeManager = (() => {
    const STORAGE_KEY = 'cp_theme_mode';

    const initTheme = () => {
        const savedTheme = localStorage.getItem(STORAGE_KEY) || 'light';
        setTheme(savedTheme);
    };

    const setTheme = (theme) => {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem(STORAGE_KEY, theme);
        updateThemeUI(theme);
    };

    const toggleTheme = () => {
        const currentTheme = localStorage.getItem(STORAGE_KEY) || 'light';
        const nextTheme = currentTheme === 'light' ? 'dark' : 'light';
        setTheme(nextTheme);
        return nextTheme;
    };

    const updateThemeUI = (theme) => {
        const toggleBtns = document.querySelectorAll('.theme-toggle-btn');
        toggleBtns.forEach(btn => {
            if (theme === 'dark') {
                btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`;
                btn.setAttribute('title', 'Switch to Light Mode');
            } else {
                btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
                btn.setAttribute('title', 'Switch to Dark Mode');
            }
        });
    };

    return {
        initTheme,
        setTheme,
        toggleTheme
    };
})();

// Auto initialization
document.addEventListener('DOMContentLoaded', ThemeManager.initTheme);
