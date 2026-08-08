/**
 * Pure HTML Canvas Charting Engine (CampusPulse)
 * Adds legends + interactive hover tooltips on top of the base charts.
 */
const AnalyticsEngine = (() => {
    const COLORS = ['#7C3AED', '#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#06B6D4', '#EC4899', '#8B5CF6'];
    const hitRegions = new WeakMap();

    const renderLegend = (canvasId, labels, data, colors) => {
        const legendEl = document.getElementById(canvasId + '-legend');
        if (!legendEl) return;
        const total = data.reduce((a, b) => a + b, 0) || 1;
        legendEl.innerHTML = labels.map((l, i) => `
            <span style="display:inline-flex; align-items:center; gap:0.35rem; font-size:0.75rem; margin-right:0.75rem; color:var(--text-muted);">
                <span style="width:10px; height:10px; border-radius:2px; background:${colors[i % colors.length]}; display:inline-block;"></span>
                ${Utils.escapeHtml(l)} (${data[i]})
            </span>`).join('');
    };

    const bindTooltip = (canvas, regions, labels, values) => {
        const parent = canvas.parentElement;
        const tip = document.createElement('div');
        tip.className = 'chart-tooltip';
        tip.style.display = 'none';
        parent.appendChild(tip);
        hitRegions.set(canvas, { regions, labels, values });

        canvas.addEventListener('mousemove', (e) => {
            const rect = canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const regs = hitRegions.get(canvas);
            if (!regs) return;
            const idx = regs.regions.findIndex(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
            if (idx >= 0) {
                tip.innerHTML = `<strong>${Utils.escapeHtml(regs.labels[idx])}</strong><br>${regs.values[idx]}`;
                tip.style.display = 'block';
                tip.style.left = Math.min(x + 12, rect.width - 140) + 'px';
                tip.style.top = Math.max(y - 40, 4) + 'px';
            } else {
                tip.style.display = 'none';
            }
        });
        canvas.addEventListener('mouseleave', () => { tip.style.display = 'none'; });
    };

    // Render Bar Chart
    const drawBarChart = (canvasId, labels, data, colors = COLORS) => {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const width = canvas.width = canvas.parentElement.clientWidth || 400;
        const height = canvas.height = canvas.parentElement.clientHeight || 250;

        ctx.clearRect(0, 0, width, height);

        const padding = 40;
        const chartWidth = width - padding * 2;
        const chartHeight = height - padding * 2;
        const maxVal = Math.max(...data, 10);

        ctx.beginPath();
        ctx.strokeStyle = 'var(--border-color, #CBD5E1)';
        ctx.lineWidth = 1;
        ctx.moveTo(padding, padding);
        ctx.lineTo(padding, height - padding);
        ctx.lineTo(width - padding, height - padding);
        ctx.stroke();

        const slot = chartWidth / Math.max(data.length, 1);
        const barWidth = slot * 0.55;
        const gap = slot * 0.45;
        const regions = [];

        data.forEach((val, i) => {
            const barH = (val / maxVal) * chartHeight;
            const x = padding + i * slot + gap / 2;
            const y = height - padding - barH;

            const grad = ctx.createLinearGradient(0, y, 0, height - padding);
            grad.addColorStop(0, colors[i % colors.length]);
            grad.addColorStop(1, colors[i % colors.length] + '88');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(x, y, barWidth, barH, [4, 4, 0, 0]);
            ctx.fill();
            regions.push({ x: padding + i * slot, y: padding, w: slot, h: chartHeight });

            ctx.fillStyle = 'var(--text-muted, #64748B)';
            ctx.font = '11px Inter, sans-serif';
            ctx.textAlign = 'center';
            const shortLabel = labels[i].length > 8 ? labels[i].substring(0, 7) + '..' : labels[i];
            ctx.fillText(shortLabel, x + barWidth / 2, height - padding + 15);

            ctx.fillStyle = 'var(--text-main, #0F172A)';
            ctx.font = 'bold 11px Inter, sans-serif';
            ctx.fillText(val, x + barWidth / 2, y - 5);
        });

        renderLegend(canvasId, labels, data, colors);
        bindTooltip(canvas, regions, labels, data);
    };

    // Render Donut Chart
    const drawDonutChart = (canvasId, labels, data, colors = COLORS) => {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const width = canvas.width = canvas.parentElement.clientWidth || 300;
        const height = canvas.height = canvas.parentElement.clientHeight || 250;

        ctx.clearRect(0, 0, width, height);

        const total = data.reduce((a, b) => a + b, 0) || 1;
        const centerX = width / 2;
        const centerY = height / 2;
        const radius = Math.min(width, height) / 2 - 20;
        const innerRadius = radius * 0.6;
        const regions = [];

        let startAngle = 0;
        data.forEach((val, i) => {
            const sliceAngle = (val / total) * 2 * Math.PI;

            ctx.fillStyle = colors[i % colors.length];
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
            ctx.arc(centerX, centerY, innerRadius, startAngle + sliceAngle, startAngle, true);
            ctx.closePath();
            ctx.fill();

            const mid = startAngle + sliceAngle / 2;
            regions.push({ x: centerX + radius * Math.cos(mid) - 20, y: centerY + radius * Math.sin(mid) - 20, w: 40, h: 40 });

            // Percentage label for meaningful slices
            const pct = Math.round((val / total) * 100);
            if (pct >= 5) {
                const lx = centerX + (radius * 0.8) * Math.cos(mid);
                const ly = centerY + (radius * 0.8) * Math.sin(mid);
                ctx.fillStyle = '#fff';
                ctx.font = 'bold 11px Inter, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(pct + '%', lx, ly);
            }

            startAngle += sliceAngle;
        });

        ctx.fillStyle = 'var(--text-main, #0F172A)';
        ctx.font = 'bold 18px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(total, centerX, centerY - 6);
        ctx.font = '10px Inter, sans-serif';
        ctx.fillStyle = 'var(--text-muted, #64748B)';
        ctx.fillText('Total', centerX, centerY + 12);

        renderLegend(canvasId, labels, data, colors);
        bindTooltip(canvas, regions, labels, data);
    };

    // Render Line Trend Chart
    const drawLineChart = (canvasId, labels, data, color = '#7C3AED') => {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const width = canvas.width = canvas.parentElement.clientWidth || 400;
        const height = canvas.height = canvas.parentElement.clientHeight || 220;

        ctx.clearRect(0, 0, width, height);

        const padding = 35;
        const chartWidth = width - padding * 2;
        const chartHeight = height - padding * 2;
        const maxVal = Math.max(...data, 10);
        const regions = [];

        const points = data.map((val, i) => {
            const x = padding + (i / (data.length - 1 || 1)) * chartWidth;
            const y = height - padding - (val / maxVal) * chartHeight;
            return { x, y, val };
        });

        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        points.forEach((pt, i) => {
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();

        ctx.lineTo(points[points.length - 1].x, height - padding);
        ctx.lineTo(points[0].x, height - padding);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, padding, 0, height - padding);
        grad.addColorStop(0, 'rgba(124, 58, 237, 0.25)');
        grad.addColorStop(1, 'rgba(124, 58, 237, 0)');
        ctx.fillStyle = grad;
        ctx.fill();

        points.forEach((pt, i) => {
            ctx.beginPath();
            ctx.fillStyle = color;
            ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = 'var(--text-muted, #64748B)';
            ctx.font = '10px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(labels[i], pt.x, height - padding + 15);

            regions.push({ x: pt.x - 14, y: pt.y - 14, w: 28, h: 28 });
        });

        renderLegend(canvasId, labels, data, [color]);
        bindTooltip(canvas, regions, labels, data);
    };

    return {
        drawBarChart,
        drawDonutChart,
        drawLineChart
    };
})();
