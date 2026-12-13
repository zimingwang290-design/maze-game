/**
 * Emberlight Maze - Procedural Generation and Logic
 */

export class SeededRNG {
    constructor(seed) {
        this.seed = seed || Math.random();
    }
    // LCG
    next() {
        this.seed = (this.seed * 1664525 + 1013904223) % 4294967296;
        return this.seed / 4294967296;
    }
    range(min, max) {
        return Math.floor(this.next() * (max - min)) + min;
    }
    pick(arr) {
        return arr[Math.floor(this.next() * arr.length)];
    }
    shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(this.next() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }
}

export const CELL_SIZE = 32;

export const LEVEL_CONFIGS = [
    { w: 15, h: 11, shards: 3, braziers: 2, drain: 0.05 },
    { w: 19, h: 13, shards: 3, braziers: 3, drain: 0.06 },
    { w: 23, h: 17, shards: 4, braziers: 4, drain: 0.07 },
    { w: 27, h: 19, shards: 5, braziers: 5, drain: 0.08 },
    { w: 29, h: 19, shards: 5, braziers: 6, drain: 0.10 }
];

export function generateMaze(width, height, rng) {
    const grid = Array.from({ length: height }, () => 
        Array.from({ length: width }, () => ({
            n: true, s: true, e: true, w: true,
            visited: false,
            x: 0, y: 0 // Grid coordinates
        }))
    );

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            grid[y][x].x = x;
            grid[y][x].y = y;
        }
    }

    const stack = [];
    let current = grid[0][0];
    current.visited = true;
    let visitedCount = 1;
    const totalCells = width * height;

    const getNeighbors = (cell) => {
        const { x, y } = cell;
        const neighbors = [];
        if (y > 0 && !grid[y - 1][x].visited) neighbors.push({ cell: grid[y - 1][x], dir: 'n', opp: 's' });
        if (y < height - 1 && !grid[y + 1][x].visited) neighbors.push({ cell: grid[y + 1][x], dir: 's', opp: 'n' });
        if (x > 0 && !grid[y][x - 1].visited) neighbors.push({ cell: grid[y][x - 1], dir: 'w', opp: 'e' });
        if (x < width - 1 && !grid[y][x + 1].visited) neighbors.push({ cell: grid[y][x + 1], dir: 'e', opp: 'w' });
        return neighbors;
    };

    while (visitedCount < totalCells) {
        const neighbors = getNeighbors(current);
        if (neighbors.length > 0) {
            const { cell: next, dir, opp } = rng.pick(neighbors);
            current[dir] = false;
            next[opp] = false;
            stack.push(current);
            current = next;
            current.visited = true;
            visitedCount++;
        } else if (stack.length > 0) {
            current = stack.pop();
        }
    }

    // Knock some holes to create loops
    const loopCount = Math.floor((width * height) * 0.05);
    for (let i = 0; i < loopCount; i++) {
        const rx = rng.range(1, width - 1);
        const ry = rng.range(1, height - 1);
        const dirs = ['n', 's', 'e', 'w'];
        const d = rng.pick(dirs);
        const cell = grid[ry][rx];
        if (d === 'n') { cell.n = false; grid[ry - 1][rx].s = false; }
        else if (d === 's') { cell.s = false; grid[ry + 1][rx].n = false; }
        else if (d === 'e') { cell.e = false; grid[ry][rx + 1].w = false; }
        else if (d === 'w') { cell.w = false; grid[ry][rx - 1].e = false; }
    }
    // Correcting the s case
    // Re-doing loop holes properly
    for (let i = 0; i < loopCount; i++) {
        const rx = rng.range(0, width);
        const ry = rng.range(0, height);
        const cell = grid[ry][rx];
        if (ry > 0 && cell.n) { cell.n = false; grid[ry - 1][rx].s = false; }
        else if (rx > 0 && cell.w) { cell.w = false; grid[ry][rx - 1].e = false; }
    }

    return grid;
}

export function solveBFS(grid, start, end = null) {
    const queue = [{ x: start.x, y: start.y, dist: 0, path: [] }];
    const visited = new Set();
    const distances = [];
    const width = grid[0].length;
    const height = grid.length;

    for (let y = 0; y < height; y++) {
        distances[y] = new Array(width).fill(Infinity);
    }

    while (queue.length > 0) {
        const { x, y, dist, path } = queue.shift();
        const key = `${x},${y}`;
        if (visited.has(key)) continue;
        visited.add(key);
        distances[y][x] = dist;

        if (end && x === end.x && y === end.y) {
            return { dist, path: [...path, { x, y }] };
        }

        const cell = grid[y][x];
        const newPath = [...path, { x, y }];
        if (!cell.n) queue.push({ x, y: y - 1, dist: dist + 1, path: newPath });
        if (!cell.s) queue.push({ x, y: y + 1, dist: dist + 1, path: newPath });
        if (!cell.e) queue.push({ x: x + 1, y, dist: dist + 1, path: newPath });
        if (!cell.w) queue.push({ x: x - 1, y, dist: dist + 1, path: newPath });
    }

    return distances;
}

export function getDeadEnds(grid) {
    const deadEnds = [];
    for (let y = 0; y < grid.length; y++) {
        for (let x = 0; x < grid[0].length; x++) {
            const cell = grid[y][x];
            let walls = 0;
            if (cell.n) walls++;
            if (cell.s) walls++;
            if (cell.e) walls++;
            if (cell.w) walls++;
            if (walls === 3 && !(x === 0 && y === 0)) {
                deadEnds.push({ x, y });
            }
        }
    }
    return deadEnds;
}
