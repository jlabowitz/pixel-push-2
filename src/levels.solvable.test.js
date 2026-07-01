import { describe, it, expect } from "vitest";
import { levels } from "./levels";

// A standalone BFS Sokoban solver, written for testing only (no dependency
// on useSokoban or any file outside the repo). State = player position +
// set of box positions. Explores push-based moves; a level is solvable if
// any reachable state has every target covered by a box.
//
// This deliberately duplicates level-parsing logic rather than importing it
// from useSokoban.js, so this test exercises the level data against an
// independent implementation of the rules, rather than validating the hook
// against itself.

const DIRECTIONS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function parseGrid(grid) {
  const walls = new Set();
  const targets = new Set();
  const boxes = new Set();
  let player = null;

  grid.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      const key = `${r},${c}`;
      if (ch === "#") walls.add(key);
      if (ch === "." || ch === "*" || ch === "+") targets.add(key);
      if (ch === "$" || ch === "*") boxes.add(key);
      if (ch === "@" || ch === "+") player = key;
    });
  });

  return { walls, targets, boxes, player };
}

function boxesKey(boxes) {
  return [...boxes].sort().join("|");
}

function stateKey(player, boxes) {
  return `${player}#${boxesKey(boxes)}`;
}

function isWon(targets, boxes) {
  return [...targets].every((t) => boxes.has(t));
}

/**
 * Breadth-first search over (player, boxes) states using push semantics
 * identical to a standard Sokoban ruleset: the player can walk freely
 * through open floor, and pushes a box only by moving directly into it,
 * provided the tile beyond the box is clear (not a wall, not another box).
 *
 * Returns true if some sequence of moves reaches a state where every
 * target is covered by a box.
 */
function isSolvable(grid, { maxStates = 200000 } = {}) {
  const { walls, targets, boxes, player } = parseGrid(grid);

  if (player === null) {
    throw new Error("Level has no player start position ('@' or '+')");
  }

  if (isWon(targets, boxes)) return true;

  const startBoxes = boxes;
  const visited = new Set([stateKey(player, startBoxes)]);
  const queue = [{ player, boxes: startBoxes }];
  let statesExplored = 0;

  while (queue.length > 0) {
    const { player: curPlayer, boxes: curBoxes } = queue.shift();
    statesExplored += 1;
    if (statesExplored > maxStates) {
      throw new Error(
        `Solver exceeded ${maxStates} states without finishing - level may be unsolvable or too large`
      );
    }

    const [pr, pc] = curPlayer.split(",").map(Number);

    for (const [dr, dc] of DIRECTIONS) {
      const nextPlayer = `${pr + dr},${pc + dc}`;
      if (walls.has(nextPlayer)) continue;

      let nextBoxes = curBoxes;
      if (curBoxes.has(nextPlayer)) {
        const nextBoxPos = `${pr + 2 * dr},${pc + 2 * dc}`;
        if (walls.has(nextBoxPos) || curBoxes.has(nextBoxPos)) continue;
        nextBoxes = new Set(curBoxes);
        nextBoxes.delete(nextPlayer);
        nextBoxes.add(nextBoxPos);
      }

      if (isWon(targets, nextBoxes)) return true;

      const key = stateKey(nextPlayer, nextBoxes);
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push({ player: nextPlayer, boxes: nextBoxes });
    }
  }

  return false;
}

describe("solver sanity checks", () => {
  it("reports a trivially solved level (box already on target) as solvable", () => {
    const grid = ["####", "#@*#", "####"];
    expect(isSolvable(grid)).toBe(true);
  });

  it("reports an unreachable target as unsolvable", () => {
    const grid = ["#####", "#@$ #", "##.##", "#####"];
    // Target is walled off from the box's row entirely (box can only move
    // horizontally in row 1; target sits behind a wall in row 2).
    expect(isSolvable(grid)).toBe(false);
  });

  it("reports a level with a box in a corner (no adjacent target) as unsolvable", () => {
    const grid = ["#####", "#$  #", "#  .#", "#@  #", "#####"];
    // Box starts in the top-left corner; a box in a corner with walls on
    // two perpendicular sides can never be pushed anywhere.
    expect(isSolvable(grid)).toBe(false);
  });
});

describe("levels.js - solvability", () => {
  it("defines exactly 6 levels", () => {
    expect(levels.length).toBe(6);
  });

  it.each(levels.map((level, index) => ({ index, level })))(
    "level $index ($level.name) is solvable",
    ({ level }) => {
      expect(isSolvable(level.grid)).toBe(true);
    }
  );
});
