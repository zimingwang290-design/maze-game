# Emberlight Maze - Design Notes

## Mechanics
- **Core Loop**: Explore -> Collect -> Refill -> Exit.
- **Flame Drain**: Logic in `main.js` calculates drain based on `LEVEL_CONFIGS`. Base drain is per second, with a penalty per step.
- **Braziers**: Placed along the path but away from the start/end to force exploration.
- **Hearts**: Penalty for zero flame. Respawning at start preserves collected shards but resets exploration state (visual only, pathing still works if previously visited).

## Difficulty Curve
1. **Level 1**: 15x11, 3 shards, slow drain. Intro to mechanics.
2. **Level 2**: 21x15, 3 shards, faster drain.
3. **Level 3**: 25x19, 4 shards. Maze complexity increases.
4. **Level 4**: 31x23, 5 shards. Large maze, high stakes.
5. **Level 5**: 35x27, 5 shards, very fast drain. Requires strategic brazier usage.

## Screenshot States
Implementation details for deterministic states in `main.js`:
- `?shot=cover&seed=7`: Sets state to Level 3. Simulates a path that explores ~45% of the maze and collects 2 shards. Positions player mid-maze.
- `?shot=play&seed=7`: Sets state to Level 2. Simulates early exploration (~25%).
- `?shot=gate&seed=7`: Sets state to Level 3. Collects all shards and moves player adjacent to the exit gate.
- `?shot=win&seed=7`: Triggers the win overlay for Level 3.

## Visual Polish
- **Gradients**: Lantern uses `createRadialGradient` with `destination-out` composite operation to "punch holes" in the fog.
- **Particles**: Simple particle system in `render.js` for win confetti and flickering braziers.
- **Interpolation**: Player position is interpolated in `main.js` `loop` for 60fps smooth movement.
