/**
 * Validation & Password Strength Module
 */
const Validation = (() => {
    const checkPasswordStrength = (password) => {
        let score = 0;
        if (!password) return { score: 0, label: 'Empty', color: '#CBD5E1' };

        if (password.length >= 8) score += 25;
        if (/[A-Z]/.test(password)) score += 25;
        if (/[0-9]/.test(password)) score += 25;
        if (/[^A-Za-z0-9]/.test(password)) score += 25;

        if (score <= 25) return { score, label: 'Weak', color: '#EF4444' };
        if (score <= 50) return { score, label: 'Fair', color: '#F59E0B' };
        if (score <= 75) return { score, label: 'Good', color: '#3B82F6' };
        return { score, label: 'Strong', color: '#10B981' };
    };

    const generateCaptcha = () => {
        const num1 = Math.floor(Math.random() * 9) + 2;
        const num2 = Math.floor(Math.random() * 9) + 2;
        return {
            text: `${num1} + ${num2} = ?`,
            answer: num1 + num2
        };
    };

    const drawCaptcha = (canvas, captcha) => {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        // noisy background
        ctx.fillStyle = 'var(--primary-light, #EDE9FE)';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 30; i++) {
            ctx.fillStyle = `rgba(124,58,237,${Math.random() * 0.25})`;
            ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3);
        }
        // wavy lines
        ctx.strokeStyle = 'rgba(124,58,237,0.35)';
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(0, Math.random() * h);
            for (let x = 0; x <= w; x += 10) {
                ctx.lineTo(x, h / 2 + Math.sin((x + i * 40) / 20) * 8);
            }
            ctx.stroke();
        }
        // text
        ctx.font = 'bold 26px monospace';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#5B21B6';
        ctx.textAlign = 'center';
        for (let i = 0; i < captcha.text.length; i++) {
            const ch = captcha.text[i];
            const x = 22 + i * 24;
            ctx.save();
            ctx.translate(x, h / 2 + Math.sin(i) * 3);
            ctx.rotate((Math.random() - 0.5) * 0.4);
            ctx.fillText(ch, 0, 0);
            ctx.restore();
        }
    };

    const validateEmail = (email) => {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    };

    return {
        checkPasswordStrength,
        generateCaptcha,
        drawCaptcha,
        validateEmail
    };
})();
