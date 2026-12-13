/**
 * Emberlight Maze - Main Game Engine
 */

import { SeededRNG, LEVEL_CONFIGS, generateMaze, solveBFS, getDeadEnds } from './maze.js';
import { audio } from './audio.js';
import { Renderer } from './render.js';
import { initHelp } from './help.js';

const STATE = { TITLE: 0, PLAYING: 1, WON: 2, DEAD: 3, PAUSED: 4 };

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.mCanvas = document.getElementById('minimapCanvas');
        this.renderer = new Renderer(this.canvas, this.mCanvas);
        this.state = STATE.TITLE;
        this.level = 0;
        this.seed = 7;
        this.rng = null;
        
        this.player = { x: 0, y: 0, targetX: 0, targetY: 0, moveProgress: 0 };
        this.grid = [];
        this.visited = [];
        this.shards = [];
        this.braziers = [];
        this.gate = { x: 0, y: 0, unlocked: false, shardsCollected: 0, totalShards: 0 };
        
        this.stats = { time: 0, steps: 0, hearts: 3, flame: 1.0, score: 0 };
        this.keys = {};
        this.path = [];
        this.trail = new Set();
        this.shotMode = false;
        this.lastTime = 0;
        
        this.initListeners();
        initHelp();
        this.checkScreenshotMode();
        requestAnimationFrame(this.loop.bind(this));
    }

    initListeners() {
        window.addEventListener('keydown', e => {
            this.keys[e.code] = true;
            if (e.code === 'KeyM') audio.toggleMute();
            if (e.code === 'KeyP' || e.code === 'Escape') {
                if (this.state === STATE.PLAYING) this.state = STATE.PAUSED;
                else if (this.state === STATE.PAUSED) this.state = STATE.PLAYING;
            }
            if (e.code === 'KeyR' && this.state === STATE.PLAYING) this.startLevel(this.level);
        });
        window.addEventListener('keyup', e => this.keys[e.code] = false);
        
        this.canvas.addEventListener('click', e => {
            if (this.state !== STATE.PLAYING) return;
            const rect = this.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            const cs = this.renderer.cellSizeFor(this.grid);
            const mazeW = this.grid[0].length * cs;
            const mazeH = this.grid.length * cs;
            const offsetX = (this.canvas.width - mazeW) / 2;
            const offsetY = 44 + (this.canvas.height - 44 - mazeH) / 2;
            const gx = Math.floor((x - offsetX) / cs);
            const gy = Math.floor((y - offsetY) / cs);
            
            if (gx >= 0 && gx < this.grid[0].length && gy >= 0 && gy < this.grid.length) {
                if (this.visited[gy][gx]) {
                    const res = solveBFS(this.grid, { x: this.player.x, y: this.player.y }, { x: gx, y: gy });
                    if (res && res.path) {
                        this.path = res.path.slice(1);
                    }
                }
            }
        });

        document.getElementById('startBtn').onclick = () => this.startGame();
        document.getElementById('nextBtn').onclick = () => this.nextLevel();
        document.getElementById('retryBtn').onclick = () => this.startGame();
    }

    checkScreenshotMode() {
        const params = new URLSearchParams(window.location.search);
        const shot = params.get('shot');
        const seed = parseInt(params.get('seed')) || 7;
        
        if (shot) {
            this.shotMode = true;
            this.seed = seed;
            if (shot === 'cover') {
                this.level = 2;
                this.startLevel(this.level);
                this.simulateExploration(0.45, 2);
                this.placePlayerAtExplored(0.62);
                this.stats.time = 83400;
                this.stats.steps = 148;
                this.stats.score = 1250;
                this.stats.flame = 0.7;
                this.state = STATE.PLAYING;
            } else if (shot === 'play') {
                this.level = 1;
                this.startLevel(this.level);
                this.simulateExploration(0.28, 1);
                this.placePlayerAtExplored(0.55);
                this.stats.time = 41200;
                this.stats.steps = 73;
                this.stats.score = 450;
                this.stats.flame = 0.82;
                this.state = STATE.PLAYING;
            } else if (shot === 'gate') {
                this.level = 2;
                this.startLevel(this.level);
                this.simulateExploration(0.85, this.gate.totalShards);
                this.gate.unlocked = true;
                const near = this.neighborOfGate();
                this.player.x = near.x; this.player.y = near.y;
                this.player.targetX = near.x; this.player.targetY = near.y;
                this.revealAround(near.x, near.y, 4);
                this.stats.time = 118600;
                this.stats.steps = 231;
                this.stats.score = 2100;
                this.stats.flame = 0.58;
                this.state = STATE.PLAYING;
            } else if (shot === 'win') {
                this.level = 2;
                this.startLevel(this.level);
                this.simulateExploration(0.9, this.gate.totalShards);
                this.gate.unlocked = true;
                this.player.x = this.gate.x; this.player.y = this.gate.y;
                this.player.targetX = this.gate.x; this.player.targetY = this.gate.y;
                this.stats.time = 96400;
                this.stats.steps = 204;
                this.stats.score = 2904;
                this.stats.flame = 0.64;
                this.state = STATE.WON;
                this.renderer.addConfetti();
            }
            this.updateHUD();
            this.showOverlay();
        }
    }

    revealAround(cx, cy, radius) {
        for (let y = Math.max(0, cy - radius); y <= Math.min(this.grid.length - 1, cy + radius); y++) {
            for (let x = Math.max(0, cx - radius); x <= Math.min(this.grid[0].length - 1, cx + radius); x++) {
                if (Math.hypot(x - cx, y - cy) <= radius + 0.4) this.visited[y][x] = true;
            }
        }
    }

    placePlayerAtExplored(fraction) {
        const cells = [];
        for (let y = 0; y < this.grid.length; y++)
            for (let x = 0; x < this.grid[0].length; x++)
                if (this.visited[y][x]) cells.push({ x, y });
        const cx = this.grid[0].length * fraction, cy = this.grid.length * 0.55;
        cells.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
        const spot = cells[0] || { x: 0, y: 0 };
        this.player.x = spot.x; this.player.y = spot.y;
        this.player.targetX = spot.x; this.player.targetY = spot.y;
        this.revealAround(spot.x, spot.y, 4);
    }

    neighborOfGate() {
        const g = this.grid[this.gate.y][this.gate.x];
        if (!g.w) return { x: this.gate.x - 1, y: this.gate.y };
        if (!g.e) return { x: this.gate.x + 1, y: this.gate.y };
        if (!g.n) return { x: this.gate.x, y: this.gate.y - 1 };
        return { x: this.gate.x, y: this.gate.y + 1 };
    }

    simulateExploration(percent, shardCount) {
        const total = this.grid.length * this.grid[0].length;
        const target = Math.floor(total * percent);
        let count = 0;
        // Simple random walk or BFS expansion to mark visited
        const queue = [{x:0, y:0}];
        const visited = new Set();
        while(queue.length > 0 && count < target) {
            const curr = queue.shift();
            const key = `${curr.x},${curr.y}`;
            if(visited.has(key)) continue;
            visited.add(key);
            this.visited[curr.y][curr.x] = true;
            this.trail.add(curr.x + ',' + curr.y);
            count++;
            
            const cell = this.grid[curr.y][curr.x];
            if(!cell.n) queue.push({x: curr.x, y: curr.y-1});
            if(!cell.s) queue.push({x: curr.x, y: curr.y+1});
            if(!cell.e) queue.push({x: curr.x+1, y: curr.y});
            if(!cell.w) queue.push({x: curr.x-1, y: curr.y});
            // Shuffle queue for random-ish exploration
            for (let i = queue.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [queue[i], queue[j]] = [queue[j], queue[i]];
            }
        }
        // Set shards collected
        for(let i=0; i<shardCount; i++) {
            if(this.shards[i]) {
                this.shards[i].collected = true;
                this.gate.shardsCollected++;
            }
        }
        if(this.gate.shardsCollected >= this.gate.totalShards) this.gate.unlocked = true;
    }

    startGame() {
        audio.init();
        this.level = 0;
        this.stats.hearts = 3;
        this.stats.score = 0;
        this.startLevel(this.level);
        this.state = STATE.PLAYING;
        this.showOverlay();
    }

    startLevel(idx) {
        const conf = LEVEL_CONFIGS[idx] || LEVEL_CONFIGS[LEVEL_CONFIGS.length - 1];
        this.rng = new SeededRNG(this.seed + idx);
        this.grid = generateMaze(conf.w, conf.h, this.rng);
        this.visited = Array.from({ length: conf.h }, () => new Array(conf.w).fill(false));
        this.visited[0][0] = true;
        
        this.player = { x: 0, y: 0, targetX: 0, targetY: 0, moveProgress: 0 };
        this.stats.time = 0;
        this.stats.steps = 0;
        this.stats.flame = 1.0;
        this.path = [];
        this.trail = new Set(['0,0']);
        
        // Place Gate (furthest from start)
        const dists = solveBFS(this.grid, { x: 0, y: 0 });
        let maxDist = 0, gatePos = { x: 0, y: 0 };
        for (let y = 0; y < conf.h; y++) {
            for (let x = 0; x < conf.w; x++) {
                if (dists[y][x] > maxDist) {
                    maxDist = dists[y][x];
                    gatePos = { x, y };
                }
            }
        }
        this.gate = { x: gatePos.x, y: gatePos.y, unlocked: false, shardsCollected: 0, totalShards: conf.shards };
        
        // Place Shards (in dead ends)
        const deadEnds = getDeadEnds(this.grid).filter(p => !(p.x === gatePos.x && p.y === gatePos.y));
        this.rng.shuffle(deadEnds);
        this.shards = deadEnds.slice(0, conf.shards).map(p => ({ x: p.x, y: p.y, collected: false }));
        
        // Place Braziers
        const brazierPoints = [];
        for (let y = 1; y < conf.h - 1; y++) {
            for (let x = 1; x < conf.w - 1; x++) {
                if (dists[y][x] > 10 && dists[y][x] < maxDist - 5) brazierPoints.push({ x, y });
            }
        }
        this.rng.shuffle(brazierPoints);
        this.braziers = brazierPoints.slice(0, conf.braziers).map(p => ({ x: p.x, y: p.y, lit: false }));

        this.updateHUD();
    }

    nextLevel() {
        this.level++;
        if (this.level < LEVEL_CONFIGS.length) {
            this.startLevel(this.level);
            this.state = STATE.PLAYING;
            this.showOverlay();
        } else {
            // Game Won Completely
            this.startGame();
        }
    }

    update(dt) {
        if (this.shotMode) return;
        if (this.state !== STATE.PLAYING) return;
        
        this.stats.time += dt;
        const conf = LEVEL_CONFIGS[this.level] || LEVEL_CONFIGS[LEVEL_CONFIGS.length-1];
        this.stats.flame -= conf.drain * (dt / 1000);
        
        if (this.stats.flame <= 0) {
            this.die();
            return;
        }

        // Movement
        if (this.player.moveProgress > 0) {
            this.player.moveProgress -= dt * 0.01;
            if (this.player.moveProgress <= 0) {
                this.player.moveProgress = 0;
                this.player.x = this.player.targetX;
                this.player.y = this.player.targetY;
                this.onCellReached();
            }
        } else {
            let dx = 0, dy = 0;
            if (this.path.length > 0) {
                const next = this.path[0];
                dx = next.x - this.player.x;
                dy = next.y - this.player.y;
                this.path.shift();
            } else {
                if (this.keys['ArrowUp'] || this.keys['KeyW']) dy = -1;
                else if (this.keys['ArrowDown'] || this.keys['KeyS']) dy = 1;
                else if (this.keys['ArrowLeft'] || this.keys['KeyA']) dx = -1;
                else if (this.keys['ArrowRight'] || this.keys['KeyD']) dx = 1;
            }

            if (dx !== 0 || dy !== 0) {
                const cell = this.grid[this.player.y][this.player.x];
                let blocked = false;
                if (dx === 1 && cell.e) blocked = true;
                if (dx === -1 && cell.w) blocked = true;
                if (dy === 1 && cell.s) blocked = true;
                if (dy === -1 && cell.n) blocked = true;
                
                if (!blocked) {
                    this.player.targetX = this.player.x + dx;
                    this.player.targetY = this.player.y + dy;
                    this.player.moveProgress = 1.0;
                    this.stats.steps++;
                    this.stats.flame -= 0.005; // Extra drain for moving
                    audio.playStep();
                } else {
                    this.renderer.shake = 5;
                }
            }
        }
        
        this.updateHUD();
    }

    onCellReached() {
        const px = this.player.x;
        const py = this.player.y;
        this.visited[py][px] = true;
        this.trail.add(px + ',' + py);
        this.revealAround(px, py, 3);
        
        // Collect shards
        this.shards.forEach(s => {
            if (!s.collected && s.x === px && s.y === py) {
                s.collected = true;
                this.gate.shardsCollected++;
                this.stats.score += 250;
                audio.playShard();
                if (this.gate.shardsCollected >= this.gate.totalShards) {
                    this.gate.unlocked = true;
                    audio.playGate();
                }
            }
        });
        
        // Braziers
        this.braziers.forEach(b => {
            if (b.x === px && b.y === py) {
                if (!b.lit) {
                    b.lit = true;
                    this.stats.score += 100;
                    audio.playBrazier();
                }
                this.stats.flame = Math.min(1.0, this.stats.flame + 0.3);
            }
        });
        
        // Exit
        if (this.gate.unlocked && px === this.gate.x && py === this.gate.y) {
            this.winLevel();
        }
    }

    die() {
        this.stats.hearts--;
        audio.playLose();
        if (this.stats.hearts <= 0) {
            this.state = STATE.DEAD;
        } else {
            this.startLevel(this.level);
            this.stats.flame = 0.5;
        }
        this.showOverlay();
    }

    winLevel() {
        this.state = STATE.WON;
        const timeBonus = Math.max(0, 1000 - Math.floor(this.stats.time / 1000));
        this.stats.score += timeBonus;
        audio.playWin();
        this.renderer.addConfetti();
        this.showOverlay();
    }

    updateHUD() {
        document.getElementById('valLevel').textContent = this.level + 1;
        const ms = Math.floor(this.stats.time % 1000 / 100);
        const s = Math.floor(this.stats.time / 1000 % 60).toString().padStart(2, '0');
        const m = Math.floor(this.stats.time / 60000).toString().padStart(2, '0');
        document.getElementById('valTime').textContent = `${m}:${s}.${ms}`;
        document.getElementById('valSteps').textContent = this.stats.steps;
        document.getElementById('valShards').textContent = `${this.gate.shardsCollected}/${this.gate.totalShards}`;
        document.getElementById('valScore').textContent = this.stats.score;
        document.getElementById('flameFill').style.width = `${this.stats.flame * 100}%`;
        
        const heartsDiv = document.getElementById('valHearts');
        heartsDiv.textContent = '❤️'.repeat(this.stats.hearts);
    }

    showOverlay() {
        const overlays = ['titleOverlay', 'winOverlay', 'deadOverlay'];
        overlays.forEach(id => document.getElementById(id).style.display = 'none');
        
        if (this.state === STATE.TITLE) document.getElementById('titleOverlay').style.display = 'flex';
        else if (this.state === STATE.WON) {
            document.getElementById('winOverlay').style.display = 'flex';
            document.getElementById('winStats').textContent = `Time: ${document.getElementById('valTime').textContent} | Steps: ${this.stats.steps} | Score: ${this.stats.score}`;
        }
        else if (this.state === STATE.DEAD) {
            document.getElementById('deadOverlay').style.display = 'flex';
            document.getElementById('finalScore').textContent = this.stats.score;
        }
    }

    loop(now) {
        const dt = now - this.lastTime;
        this.lastTime = now;
        
        if (dt < 100) { // Avoid huge jumps
            this.update(dt);
        }
        
        // Interpolate player for smooth render
        const renderPlayer = {
            x: this.player.x + (this.player.targetX - this.player.x) * (1 - this.player.moveProgress),
            y: this.player.y + (this.player.targetY - this.player.y) * (1 - this.player.moveProgress)
        };
        
        this.renderer.render({
            ...this,
            player: renderPlayer
        }, now);
        
        requestAnimationFrame(this.loop.bind(this));
    }
}

new Game();
