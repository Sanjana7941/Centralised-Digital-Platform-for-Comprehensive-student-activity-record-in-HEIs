/**
 * CampusPulse Assistant - Floating AI Chat Widget
 * Live mode: OpenAI Chat Completions (key stored in localStorage, set via Settings).
 * Demo mode: offline rule-based replies so the assistant works with no API key.
 */
const AssistantChat = (() => {
    const KEY_STORAGE = 'cp_openai_api_key';
    const MODEL = 'gpt-4o-mini';
    const ENDPOINT = 'https://api.openai.com/v1/chat/completions';

    let panelEl = null;
    let messagesEl = null;
    let inputEl = null;
    let modeEl = null;
    let chatOpen = false;
    let busy = false;
    let messages = [];

    const getApiKey = () => localStorage.getItem(KEY_STORAGE) || '';
    const setApiKey = (key) => {
        if (key) localStorage.setItem(KEY_STORAGE, key.trim());
        else localStorage.removeItem(KEY_STORAGE);
        updateModeLabel();
    };

    const updateModeLabel = () => {
        if (modeEl) {
            modeEl.textContent = getApiKey() ? 'OpenAI · live' : 'Offline demo mode';
        }
    };

    const getCurrentUser = () => {
        try { return Auth.getCurrentUser(); } catch (e) { return null; }
    };

    // ---- Widget DOM ---------------------------------------------------------

    const buildWidget = () => {
        const wrap = document.createElement('div');
        wrap.id = 'assistant-widget';
        wrap.className = 'assistant-widget';

        wrap.innerHTML = `
            <div class="assistant-bubble" id="assistant-bubble" title="Ask the CampusPulse Assistant">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/><circle cx="12" cy="12" r="4"/></svg>
                <span class="assistant-bubble-dot"></span>
            </div>
            <div class="assistant-panel" id="assistant-panel">
                <div class="assistant-header">
                    <div class="assistant-avatar">✦</div>
                    <div style="flex:1; min-width:0;">
                        <strong>CampusPulse Assistant</strong>
                        <div class="assistant-subtitle" id="assistant-mode-label">Offline demo mode</div>
                    </div>
                    <button class="assistant-close" id="assistant-close" title="Close">✕</button>
                </div>
                <div class="assistant-chips" id="assistant-chips"></div>
                <div class="assistant-messages" id="assistant-messages"></div>
                <div class="assistant-input-row">
                    <input type="text" id="assistant-input" placeholder="Ask about activities, students, XP..." autocomplete="off">
                    <button class="assistant-send" id="assistant-send" title="Send">
                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(wrap);

        panelEl = wrap.querySelector('#assistant-panel');
        messagesEl = wrap.querySelector('#assistant-messages');
        inputEl = wrap.querySelector('#assistant-input');
        modeEl = wrap.querySelector('#assistant-mode-label');

        wrap.querySelector('#assistant-bubble').addEventListener('click', toggleChat);
        wrap.querySelector('#assistant-close').addEventListener('click', closeChat);
        wrap.querySelector('#assistant-send').addEventListener('click', sendMessage);
        inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendMessage(); });

        updateModeLabel();
        buildChips();
        welcomeMessage();
    };

    const buildChips = () => {
        const chipsEl = document.getElementById('assistant-chips');
        if (!chipsEl) return;
        const user = getCurrentUser();

        const chips = [
            { label: 'ℹ️ Help', ask: 'What can you do?' }
        ];
        if (user) {
            chips.push({ label: '📊 My summary', ask: 'Give me my summary' });
            if (user.role === 'Student') {
                chips.push({ label: '🪙 My XP', ask: 'What is my XP?' });
            } else {
                chips.push({ label: '⏳ Pending approvals', ask: 'Show pending approvals' });
            }
            chips.push({ label: '🏆 Top students', ask: 'Show top students' });
        } else {
            chips.push({ label: '🏫 Platform info', ask: 'What is this platform?' });
        }

        chipsEl.innerHTML = chips.map(c =>
            `<button class="assistant-chip" onclick="AssistantChat.quickAsk('${c.ask.replace(/'/g, "\\'")}')">${Utils.escapeHtml(c.label)}</button>`
        ).join('');
    };

    const welcomeMessage = () => {
        const user = getCurrentUser();
        const name = user ? user.name.split(' ')[0] : 'there';
        const roleLine = user ? ` I can also answer questions about your ${user.role} workspace.` : '';
        pushMessage('assistant', `Hi ${name}! I'm your CampusPulse platform assistant.${roleLine} Ask me anything — or try a quick action above.`);
    };

    // ---- Chat behaviour -----------------------------------------------------

    const toggleChat = () => {
        chatOpen ? closeChat() : openChat();
    };

    const openChat = () => {
        chatOpen = true;
        panelEl.classList.add('open');
        setTimeout(() => inputEl.focus(), 250);
        scrollToBottom();
    };

    const closeChat = () => {
        chatOpen = false;
        panelEl.classList.remove('open');
    };

    const pushMessage = (role, content) => {
        messages.push({ role, content });
        const row = document.createElement('div');
        row.className = `assistant-msg ${role}`;
        row.innerHTML = role === 'user'
            ? `<div class="assistant-bubble-msg">${Utils.escapeHtml(content)}</div>`
            : `<div class="assistant-avatar">✦</div><div class="assistant-bubble-msg">${Utils.escapeHtml(content).replace(/\n/g, '<br>')}</div>`;
        messagesEl.appendChild(row);
        scrollToBottom();
    };

    const scrollToBottom = () => {
        messagesEl.scrollTop = messagesEl.scrollHeight;
    };

    const quickAsk = (text) => {
        openChat();
        inputEl.value = text;
        sendMessage();
    };

    const sendMessage = async () => {
        const text = inputEl.value.trim();
        if (!text || busy) return;

        inputEl.value = '';
        pushMessage('user', text);

        const thinking = document.createElement('div');
        thinking.className = 'assistant-msg assistant thinking';
        thinking.innerHTML = `<div class="assistant-avatar">✦</div><div class="assistant-bubble-msg"><span class="assistant-dots"><span></span><span></span><span></span></span></div>`;
        messagesEl.appendChild(thinking);
        scrollToBottom();
        busy = true;

        try {
            let reply;
            if (getApiKey()) {
                reply = await callOpenAI(text);
            }
            if (!reply) {
                reply = await getDemoReply(text);
            }
            thinking.remove();
            pushMessage('assistant', reply);
        } catch (err) {
            thinking.remove();
            pushMessage('assistant', `I ran into a problem contacting OpenAI: ${Utils.escapeHtml(err.message || 'Unknown error')}. Check your API key in Settings, or I can fall back to demo mode.`);
        } finally {
            busy = false;
        }
    };

    // ---- OpenAI integration -------------------------------------------------

    const buildContext = async () => {
        const activities = await StorageEngine.getAll('activities');
        const users = await StorageEngine.getAll('users');
        const departments = await StorageEngine.getAll('departments');
        const students = users.filter(u => u.role === 'Student');

        const approved = activities.filter(a => a.status === 'Approved');
        const pending = activities.filter(a => a.status === 'Pending');
        const pendingList = pending.slice(0, 5).map(a => `- "${a.title}" by ${a.studentName} (${a.department})`);

        const topStudents = students.map(s => {
            const acts = activities.filter(a => a.studentId === s.id || a.registerNo === s.registerNo);
            return { name: s.name, registerNo: s.registerNo, xp: Utils.calculateXP(acts), cgpa: s.cgpa || 'N/A' };
        }).sort((a, b) => b.xp - a.xp).slice(0, 3)
            .map(s => `${s.name} (${s.registerNo}) - ${s.xp} XP, CGPA ${s.cgpa}`);

        const user = getCurrentUser();
        let myLine = 'No user is logged in.';
        if (user) {
            myLine = `Logged in as ${user.name}, role=${user.role}, department=${user.department || 'N/A'}`;
        }

        return [
            `You are "CampusPulse Assistant", a helpful support AI for the CampusPulse - Centralised Student Activity Platform.`,
            `Answer concisely (1-4 sentences), in a friendly tone, using ONLY the facts provided below. If the answer is not in the facts, say so and suggest where to find it.`,
            ``,
            `CURRENT SESSION:`,
            myLine,
            `Current page: ${window.location.pathname.split('/').pop() || 'index'}`,
            ``,
            `PLATFORM DATA SNAPSHOT:`,
            `- Departments: ${departments.length} (${departments.map(d => d.name).join(', ')})`,
            `- Total users: ${users.length}, students: ${students.length}`,
            `- Activities: ${activities.length} total | ${approved.length} approved | ${pending.length} pending | ${activities.filter(a => a.status === 'Rejected').length} rejected`,
            `- Pending submissions:` + (pendingList.length ? `\n${pendingList.join('\n')}` : ' none'),
            `- Top students by XP (top 3):` + (topStudents.length ? `\n${topStudents.join('\n')}` : ' none yet'),
            ``,
            `FEATURES YOU CAN HELP WITH:`,
            `- Students: submitting/editing activities, XP points, badges, certificates, profiles`,
            `- Faculty/HOD: verifying submissions (approve/reject), leaderboard, analytics charts, reports`,
            `- Placement officer: talent pool, readiness scores, CSV export`,
            `- Admin: user management, audit logs`,
            `- Anyone: reports export (CSV/JSON), theme & language settings`
        ].join('\n');
    };

    const callOpenAI = async (userText) => {
        const key = getApiKey();
        const system = await buildContext();
        const conversation = [
            { role: 'system', content: system },
            ...messages.filter(m => m.role === 'user' || m.role === 'assistant').slice(-8).map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: userText }
        ];

        const resp = await fetch(ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${key}`
            },
            body: JSON.stringify({
                model: MODEL,
                messages: conversation,
                max_tokens: 600,
                temperature: 0.6
            })
        });

        if (!resp.ok) {
            const errText = await resp.text();
            throw new Error(`${resp.status} ${errText.slice(0, 200)}`);
        }

        const data = await resp.json();
        return data.choices && data.choices[0] && data.choices[0].message
            ? data.choices[0].message.content.trim()
            : null;
    };

    // ---- Offline demo replies ----------------------------------------------

    const getDemoReply = async (text) => {
        const q = text.toLowerCase();
        const user = getCurrentUser();

        const activities = await StorageEngine.getAll('activities');
        const users = await StorageEngine.getAll('users');
        const students = users.filter(u => u.role === 'Student');
        const approved = activities.filter(a => a.status === 'Approved');
        const pending = activities.filter(a => a.status === 'Pending');
        const rejected = activities.filter(a => a.status === 'Rejected');

        const cap = [
            'Here are some things I can help with:',
            '• Student: check XP, badges, submit or edit activities, certificates',
            '• Faculty/HOD: pending approval queue, leaderboard, analytics, reports',
            '• Placement: talent pool readiness, scores, CSV export',
            '• Admin: add/edit users, audit logs',
            '• Anyone: export reports (CSV/JSON), theme & language settings',
            '',
            '💡 Tip: connect an OpenAI API key in Settings → AI Assistant for smarter answers!'
        ].join('\n');

        if (/help|what can you do|capabilit/.test(q)) return cap;

        if (/hi|hello|hey|namaste/.test(q)) {
            return user
                ? `Hello ${user.name.split(' ')[0]}! 👋 How can I help with your ${user.role} workspace today?`
                : 'Hello! 👋 Welcome to CampusPulse. Ask me anything or try a quick action below.';
        }

        if (user && /my (summary|stats|overview)/.test(q)) {
            const myActs = activities.filter(a => a.studentId === user.id || a.registerNo === user.registerNo);
            if (user.role === 'Student') {
                const myApproved = myActs.filter(a => a.status === 'Approved').length;
                const myPending = myActs.filter(a => a.status === 'Pending').length;
                return [
                    `Here's your summary, ${user.name.split(' ')[0]}:`,
                    `• Department: ${user.department || 'N/A'} (CGPA ${user.cgpa || 'N/A'})`,
                    `• Activities: ${myActs.length} total (${myApproved} approved, ${myPending} pending)`,
                    `• Total XP: ${Utils.calculateXP(myActs)} XP`,
                    `• Badges earned: ${Utils.getBadgesForStudent(myActs).length}`
                ].join('\n');
            }
            return `You're logged in as ${user.name} (${user.role}, ${user.department || 'N/A'}). There are ${pending.length} pending submissions awaiting verification and ${approved.length} approved activities institution-wide.`;
        }

        if (user && user.role === 'Student' && /my xp|my points|how much xp|badges/.test(q)) {
            const myActs = activities.filter(a => a.studentId === user.id || a.registerNo === user.registerNo);
            const badges = Utils.getBadgesForStudent(myActs);
            return `You have earned ${Utils.calculateXP(myActs)} XP from ${myActs.filter(a => a.status === 'Approved').length} verified activities. 🏅 Badges unlocked: ${badges.length ? badges.map(b => `${b.icon} ${b.name}`).join(', ') : 'none yet — keep submitting activities!'}`;
        }

        if (/pending|approval|queue|to verify/.test(q)) {
            if (pending.length === 0) return '🎉 Great news — there are no pending submissions right now!';
            return `There ${pending.length === 1 ? 'is' : 'are'} ${pending.length} pending submission${pending.length === 1 ? '' : 's'}:\n` +
                pending.slice(0, 5).map(a => `• "${a.title}" — ${a.studentName} (${a.category})`).join('\n') +
                (pending.length > 5 ? `\n...and ${pending.length - 5} more.` : '');
        }

        if (/how many student|student count|total students/.test(q)) {
            return `There are ${students.length} student${students.length === 1 ? '' : 's'} registered across ${users.filter(u => u.role !== 'Student').length} staff accounts.`;
        }

        if (/placement|ready|eligible/.test(q)) {
            const ready = students.filter(s => Utils.calculatePlacementScore(s, activities) >= 75).length;
            const avg = (students.reduce((a, s) => a + (Number(s.cgpa) || 0), 0) / (students.length || 1)).toFixed(2);
            return `Placement snapshot: ${students.length} candidates, ${ready} placement-ready (score ≥ 75), average CGPA ${avg}. Open the Placement Hub for the full talent matrix.`;
        }

        if (/top|leaderboard|rank/.test(q)) {
            if (students.length === 0) return 'No students registered yet.';
            const ranked = students.map(s => {
                const acts = activities.filter(a => a.studentId === s.id || a.registerNo === s.registerNo);
                return { name: s.name, xp: Utils.calculateXP(acts), acts: acts.filter(a => a.status === 'Approved').length };
            }).sort((a, b) => b.xp - a.xp).slice(0, 3);
            return '🏆 Top performers:\n' + ranked.map((r, i) => `${i + 1}. ${r.name} — ${r.xp} XP (${r.acts} verified)`).join('\n');
        }

        if (/department|dept|branch/.test(q)) {
            const deptMap = {};
            activities.filter(a => a.status === 'Approved').forEach(a => {
                deptMap[a.department] = (deptMap[a.department] || 0) + 1;
            });
            const lines = Object.entries(deptMap).map(([d, c]) => `• ${d}: ${c} verified activities`);
            return `Verified activity distribution by department:\n${lines.join('\n') || 'No verified activities yet.'}`;
        }

        if (/what is this platform|about|platform/.test(q)) {
            return 'This is the CampusPulse - Centralised Student Activity Platform — it tracks student co-curricular achievements from admissions to placements. Features: activity portfolios with XP & badges, faculty verification, HOD analytics, placement readiness scoring, reports export, multi-language UI, and light/dark themes.';
        }

        return [
            `I'm not sure I understood that. 🤔 Here's what I can do:`,
            `• "My summary" or "My XP"`,
            `• "Pending approvals"`,
            `• "Top students" / "Placement readiness"`,
            `• "Help" for the full capability list`,
            '',
            `For richer answers, add an OpenAI API key in Settings → AI Assistant.`
        ].join('\n');
    };

    const init = () => {
        if (document.getElementById('assistant-widget')) return;
        buildWidget();
    };

    return {
        init,
        toggleChat,
        quickAsk,
        getApiKey,
        setApiKey
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('dashboard.html')) return;
    AssistantChat.init();
});
