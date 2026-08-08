/**
 * Core - CampusPulse Application Kernel
 * Lightweight dependency-injected framework layer:
 *  - Event bus (pub/sub) for cross-module communication
 *  - DOM shorthand helpers
 *  - ID / param / debounce utilities
 * All CampusPulse modules register and communicate through Core.
 */
const Core = (() => {
    // ---- Event Bus ----------------------------------------------------------
    const handlers = {};

    const on = (event, fn) => {
        if (!handlers[event]) handlers[event] = [];
        handlers[event].push(fn);
        return () => off(event, fn);
    };

    const off = (event, fn) => {
        if (!handlers[event]) return;
        handlers[event] = handlers[event].filter(h => h !== fn);
    };

    const emit = (event, payload) => {
        (handlers[event] || []).forEach(fn => {
            try { fn(payload); } catch (e) { console.error('[core] handler error on', event, e); }
        });
    };

    // ---- DOM helpers ----------------------------------------------------------
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    const el = (tag, attrs = {}, children = []) => {
        const node = document.createElement(tag);
        Object.entries(attrs).forEach(([k, v]) => {
            if (k === 'class') node.className = v;
            else if (k === 'html') node.innerHTML = v;
            else if (k === 'text') node.textContent = v;
            else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
            else node.setAttribute(k, v);
        });
        (Array.isArray(children) ? children : [children]).forEach(c => {
            if (c) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
        });
        return node;
    };

    // ---- Utilities -------------------------------------------------------------
    const uid = () => 'cp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const now = () => Date.now();

    const debounce = (fn, ms = 250) => {
        let t;
        return (...args) => {
            clearTimeout(t);
            t = setTimeout(() => fn.apply(this, args), ms);
        };
    };

    const queryParam = (name) => new URLSearchParams(window.location.search).get(name);

    const fmtDate = (ts) => {
        if (!ts) return 'N/A';
        const d = typeof ts === 'number' ? new Date(ts) : new Date(ts);
        return isNaN(d) ? 'N/A' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    };

    const timeAgo = (ts) => {
        const diff = Date.now() - ts;
        const m = Math.floor(diff / 60000);
        if (m < 1) return 'just now';
        if (m < 60) return m + 'm ago';
        const h = Math.floor(m / 60);
        if (h < 24) return h + 'h ago';
        const d = Math.floor(h / 24);
        if (d < 30) return d + 'd ago';
        return fmtDate(ts);
    };

    return { bus: { on, off, emit }, $, $$, el, uid, now, debounce, queryParam, fmtDate, timeAgo };
})();
