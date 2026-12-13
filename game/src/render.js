/**
 * Emberlight Maze - Canvas Rendering
 * Warm lantern light over deep blue-black stone; explored cells stay readable,
 * unexplored cells are only faint silhouettes so the minimap visibly fills in.
 */

const COLORS = {
    bg: '#070a14',
    floorLit: '#2b3350',
    floorDim: '#161c30',
    floorDark: '#0a0e1a',
    wallLit: '#8fa3d9',
    wallDim: '#46538a',
    wallDark: '#1c2440',
    shard: '#ffb02e',
    gateLocked: '#9aa7c7',
    gateUnlocked: '#2ee6c8',
    brazier: '#ff7a2e',
    trail: 'rgba(255,176,46,0.10)'
};

function cellTint(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
}

export class Renderer {
    constructor(canvas, minimapCanvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.mCanvas = minimapCanvas;
        this.mCtx = minimapCanvas.getContext('2d');
        this.shake = 0;
        this.particles = [];
    }

    cellSizeFor(grid) {
        return Math.floor(Math.min(this.canvas.width / grid[0].length,
            (this.canvas.height - 44) / grid.length));
    }

    render(state, time) {
        const { grid, player, shards, braziers, gate, visited, stats } = state;
        const flame = stats ? stats.flame : 1;
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;
        const cs = this.cellSizeFor(grid);
        const mazeW = grid[0].length * cs;
        const mazeH = grid.length * cs;
        const offsetX = (width - mazeW) / 2;
        const offsetY = 44 + (height - 44 - mazeH) / 2;
        const lightR = cs * (2.6 + flame * 2.2);

        ctx.save();
        if (this.shake > 0) {
            ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
            this.shake *= 0.88;
            if (this.shake < 0.1) this.shake = 0;
        }
        const bgGrad = ctx.createRadialGradient(width / 2, height / 2, 80, width / 2, height / 2, width * 0.75);
        bgGrad.addColorStop(0, '#101830');
        bgGrad.addColorStop(1, COLORS.bg);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
        ctx.translate(offsetX, offsetY);

        const px = (player.x + 0.5) * cs;
        const py = (player.y + 0.5) * cs;
        const lit = (x, y) => Math.hypot((x + 0.5) * cs - px, (y + 0.5) * cs - py) < lightR;

        // Floors: lit near lantern, dim where explored, near-black silhouette elsewhere
        for (let y = 0; y < grid.length; y++) {
            for (let x = 0; x < grid[0].length; x++) {
                const seen = visited[y][x];
                const near = lit(x, y);
                ctx.fillStyle = near && seen ? COLORS.floorLit
                    : seen ? COLORS.floorDim : COLORS.floorDark;
                ctx.fillRect(x * cs, y * cs, cs, cs);
                if (seen) {
                    ctx.fillStyle = `rgba(255,255,255,${0.02 + cellTint(x, y) * 0.05})`;
                    ctx.fillRect(x * cs + 2, y * cs + 2, cs - 4, cs - 4);
                    if (state.trail && state.trail.has(x + ',' + y)) {
                        ctx.fillStyle = COLORS.trail;
                        ctx.beginPath();
                        ctx.arc((x + 0.5) * cs, (y + 0.5) * cs, cs * 0.09, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
        }

        // Pickups and gate (only once their cell has been seen)
        for (const b of braziers) {
            if (visited[b.y][b.x]) this.drawBrazier(ctx, (b.x + 0.5) * cs, (b.y + 0.5) * cs, cs, time, b.lit);
        }
        for (const s of shards) {
            if (!s.collected && visited[s.y][s.x]) {
                this.drawShard(ctx, (s.x + 0.5) * cs, (s.y + 0.5) * cs, cs, time);
            }
        }
        if (visited[gate.y][gate.x]) {
            this.drawGate(ctx, gate.x * cs, gate.y * cs, cs, gate.unlocked, time);
        }

        // Walls
        ctx.lineCap = 'round';
        for (let y = 0; y < grid.length; y++) {
            for (let x = 0; x < grid[0].length; x++) {
                const cell = grid[y][x];
                const seen = visited[y][x];
                const near = lit(x, y);
                ctx.strokeStyle = near && seen ? COLORS.wallLit
                    : seen ? COLORS.wallDim : COLORS.wallDark;
                ctx.lineWidth = Math.max(3, cs * 0.16);
                if (cell.n) this.line(ctx, x * cs, y * cs, (x + 1) * cs, y * cs);
                if (cell.s) this.line(ctx, x * cs, (y + 1) * cs, (x + 1) * cs, (y + 1) * cs);
                if (cell.e) this.line(ctx, (x + 1) * cs, y * cs, (x + 1) * cs, (y + 1) * cs);
                if (cell.w) this.line(ctx, x * cs, y * cs, x * cs, (y + 1) * cs);
            }
        }

        // Warm lantern glow (additive, never erases the scene)
        const glow = ctx.createRadialGradient(px, py, 0, px, py, lightR * 1.15);
        glow.addColorStop(0, 'rgba(255,190,80,0.34)');
        glow.addColorStop(0.55, 'rgba(255,140,40,0.13)');
        glow.addColorStop(1, 'rgba(255,120,30,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, lightR * 1.15, 0, Math.PI * 2);
        ctx.fill();

        // Vignette darkness away from the lantern
        const dark = ctx.createRadialGradient(px, py, lightR * 0.55, px, py, lightR * 2.1);
        dark.addColorStop(0, 'rgba(2,4,10,0)');
        dark.addColorStop(1, 'rgba(2,4,10,0.55)');
        ctx.fillStyle = dark;
        ctx.fillRect(-offsetX, -offsetY, width, height);

        this.drawPlayer(ctx, px, py, cs, time, flame);

        if (gate.unlocked) this.drawCompass(ctx, px, py, gate, cs, time);
        ctx.restore();

        this.updateParticles();
        this.drawParticles(ctx);
        this.drawMinimap(state);
    }

    line(ctx, x1, y1, x2, y2) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
    }

    drawPlayer(ctx, x, y, cs, time, flame) {
        const bob = Math.sin(time * 0.008) * cs * 0.05;
        const s = cs / 32;
        ctx.save();
        ctx.translate(x, y + bob);
        ctx.scale(s, s);
        // cloak
        ctx.fillStyle = '#f2b04a';
        ctx.beginPath();
        ctx.moveTo(-9, 12);
        ctx.quadraticCurveTo(-11, -4, 0, -13);
        ctx.quadraticCurveTo(11, -4, 9, 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c97e22';
        ctx.beginPath();
        ctx.moveTo(-9, 12);
        ctx.quadraticCurveTo(0, 6, 9, 12);
        ctx.lineTo(9, 14);
        ctx.lineTo(-9, 14);
        ctx.closePath();
        ctx.fill();
        // hood + face
        ctx.fillStyle = '#5a3a14';
        ctx.beginPath();
        ctx.arc(0, -8, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe3b3';
        ctx.beginPath();
        ctx.arc(0, -7, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#332211';
        ctx.beginPath();
        ctx.arc(-1.8, -7.5, 0.9, 0, Math.PI * 2);
        ctx.arc(1.8, -7.5, 0.9, 0, Math.PI * 2);
        ctx.fill();
        // lantern in hand
        const flicker = 0.75 + Math.sin(time * 0.02) * 0.25;
        ctx.strokeStyle = '#3a2a12';
        ctx.lineWidth = 2;
        this.line(ctx, 7, 0, 13, 3);
        ctx.fillStyle = '#3a2a12';
        ctx.fillRect(10, 3, 7, 9);
        ctx.fillStyle = `rgba(255,205,90,${flicker})`;
        ctx.shadowBlur = 16 * flame + 6;
        ctx.shadowColor = '#ffb02e';
        ctx.beginPath();
        ctx.arc(13.5, 7.5, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    drawShard(ctx, x, y, cs, time) {
        const bounce = Math.sin(time * 0.005 + x) * cs * 0.1;
        ctx.save();
        ctx.translate(x, y + bounce);
        ctx.rotate(Math.sin(time * 0.002) * 0.5);
        ctx.fillStyle = COLORS.shard;
        ctx.shadowBlur = 18;
        ctx.shadowColor = COLORS.shard;
        const r = cs * 0.3;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.65, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * 0.65, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff3d6';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.55);
        ctx.lineTo(r * 0.32, 0);
        ctx.lineTo(0, r * 0.55);
        ctx.lineTo(-r * 0.32, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    drawBrazier(ctx, x, y, cs, time, lit) {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = '#6b7699';
        ctx.fillRect(-cs * 0.28, cs * 0.18, cs * 0.56, cs * 0.12);
        ctx.fillStyle = '#39415f';
        ctx.beginPath();
        ctx.arc(0, cs * 0.18, cs * 0.3, Math.PI, 0);
        ctx.fill();
        const flicker = Math.sin(time * 0.02 + x * 0.1) * cs * 0.05;
        ctx.fillStyle = lit ? COLORS.brazier : '#8a5a30';
        ctx.shadowBlur = lit ? 20 : 8;
        ctx.shadowColor = COLORS.brazier;
        ctx.beginPath();
        ctx.moveTo(0, -cs * 0.34 + flicker);
        ctx.quadraticCurveTo(cs * 0.2, -cs * 0.05, 0, cs * 0.14);
        ctx.quadraticCurveTo(-cs * 0.2, -cs * 0.05, 0, -cs * 0.34 + flicker);
        ctx.fill();
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath();
        ctx.arc(0, -cs * 0.02, cs * 0.09, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    drawGate(ctx, x, y, cs, unlocked, time) {
        const pad = cs * 0.08;
        ctx.save();
        ctx.fillStyle = unlocked ? 'rgba(46,230,200,0.20)' : 'rgba(120,135,180,0.14)';
        ctx.fillRect(x + pad, y + pad, cs - pad * 2, cs - pad * 2);
        ctx.strokeStyle = unlocked ? COLORS.gateUnlocked : COLORS.gateLocked;
        ctx.lineWidth = Math.max(3, cs * 0.13);
        ctx.shadowBlur = unlocked ? 18 : 4;
        ctx.shadowColor = unlocked ? COLORS.gateUnlocked : '#000';
        ctx.strokeRect(x + pad, y + pad, cs - pad * 2, cs - pad * 2);
        ctx.translate(x + cs / 2, y + cs / 2);
        if (unlocked) {
            ctx.rotate(time * 0.0012);
            ctx.strokeStyle = COLORS.gateUnlocked;
            ctx.lineWidth = 2.5;
            for (let i = 0; i < 3; i++) {
                ctx.rotate(Math.PI * 2 / 3);
                ctx.beginPath();
                ctx.ellipse(0, 0, cs * 0.13, cs * 0.34, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
        } else {
            // crossed chains + padlock
            ctx.strokeStyle = '#c7d2ee';
            ctx.lineWidth = 3;
            this.line(ctx, -cs * 0.3, -cs * 0.3, cs * 0.3, cs * 0.3);
            this.line(ctx, cs * 0.3, -cs * 0.3, -cs * 0.3, cs * 0.3);
            ctx.fillStyle = '#ffb02e';
            ctx.fillRect(-cs * 0.14, -cs * 0.05, cs * 0.28, cs * 0.26);
            ctx.strokeStyle = '#ffb02e';
            ctx.beginPath();
            ctx.arc(0, -cs * 0.05, cs * 0.11, Math.PI, 0);
            ctx.stroke();
        }
        ctx.restore();
    }

    drawCompass(ctx, px, py, gate, cs, time) {
        const dx = (gate.x + 0.5) * cs - px;
        const dy = (gate.y + 0.5) * cs - py;
        const angle = Math.atan2(dy, dx);
        const dist = cs * 1.6 + Math.sin(time * 0.006) * 4;
        ctx.save();
        ctx.translate(px + Math.cos(angle) * dist, py + Math.sin(angle) * dist);
        ctx.rotate(angle);
        ctx.fillStyle = COLORS.gateUnlocked;
        ctx.shadowBlur = 12;
        ctx.shadowColor = COLORS.gateUnlocked;
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-6, -7);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-6, 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    drawMinimap(state) {
        const { grid, visited, player, shards, gate } = state;
        const ctx = this.mCtx;
        const w = grid[0].length;
        const h = grid.length;
        const s = Math.min(this.mCanvas.width / w, this.mCanvas.height / h);
        const ox = (this.mCanvas.width - w * s) / 2;
        const oy = (this.mCanvas.height - h * s) / 2;
        ctx.clearRect(0, 0, this.mCanvas.width, this.mCanvas.height);
        ctx.fillStyle = 'rgba(8,11,22,0.92)';
        ctx.fillRect(0, 0, this.mCanvas.width, this.mCanvas.height);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (!visited[y][x]) continue;
                ctx.fillStyle = '#7e92c9';
                ctx.fillRect(ox + x * s + 0.5, oy + y * s + 0.5, s - 1, s - 1);
            }
        }
        for (const sh of shards) {
            if (!sh.collected && visited[sh.y][sh.x]) {
                ctx.fillStyle = COLORS.shard;
                ctx.beginPath();
                ctx.arc(ox + (sh.x + 0.5) * s, oy + (sh.y + 0.5) * s, Math.max(2.5, s * 0.42), 0, Math.PI * 2);
                ctx.fill();
            }
        }
        if (visited[gate.y][gate.x]) {
            ctx.fillStyle = gate.unlocked ? COLORS.gateUnlocked : '#e8eefc';
            ctx.fillRect(ox + gate.x * s - 1, oy + gate.y * s - 1, s + 2, s + 2);
        }
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#ffb02e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ox + (player.x + 0.5) * s, oy + (player.y + 0.5) * s, Math.max(3, s * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(230,238,255,0.85)';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('MAP', 6, 13);
    }

    addConfetti() {
        const colors = ['#ffb02e', '#2ee6c8', '#f2b04a', '#8fa3d9', '#ffffff'];
        for (let i = 0; i < 130; i++) {
            this.particles.push({
                x: this.canvas.width / 2 + (Math.random() - 0.5) * 240,
                y: this.canvas.height / 2,
                vx: (Math.random() - 0.5) * 11,
                vy: (Math.random() - 0.5) * 11 - 5,
                color: colors[i % colors.length],
                size: Math.random() * 5 + 2,
                life: 1
            });
        }
    }

    updateParticles() {
        this.particles = this.particles.filter(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.18;
            p.life -= 0.008;
            return p.life > 0;
        });
    }

    drawParticles(ctx) {
        for (const p of this.particles) {
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y, p.size, p.size);
        }
        ctx.globalAlpha = 1;
    }
}
