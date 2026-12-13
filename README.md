# Emberlight Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/zimingwang290-design/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/zimingwang290-design/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Emberlight Maze** is an original offline browser game where you play as a lantern keeper lost in a dark stone labyrinth. Your goal is to collect all ember shards to unlock the gate and descend deeper into the maze.

## How to Play
- Navigate the dark corridors.
- Collect **Ember Shards** (orange diamonds) to unlock the exit portal.
- Your **Lantern Flame** constantly drains. Moving faster drains it quicker.
- Stand near **Braziers** (burning bowls) to refill your flame.
- If your flame hits zero, you lose a heart and respawn at the level start.
- Reach the **Exit Gate** (teal portal) once all shards are collected.

## Features
- **Procedural Mazes**: Every level is unique, generated using a recursive backtracker with added loops for non-linear exploration.
- **Atmospheric Lighting**: Fog-of-war system with a dynamic lantern light radius and persistent exploration memory.
- **Smooth Gameplay**: Interpolated cell-to-cell movement and click-to-pathfind support.
- **Immersive Audio**: Procedural WebAudio sound effects and ambient hum.
- **Adaptive Difficulty**: Mazes grow larger and flame drain increases as you progress.

## Controls
- **WASD / Arrow Keys**: Move character.
- **Mouse Click**: Pathfind to any explored cell.
- **P / Esc**: Pause game.
- **M**: Toggle mute.
- **R**: Restart current level.

## Run Instructions
This is a static browser game. No build step is required.
1. Open `game/index.html` in any modern web browser.
2. Alternatively, serve with any static server:
   ```bash
   npx serve game
   # or
   python3 -m http.server -d game
   ```
