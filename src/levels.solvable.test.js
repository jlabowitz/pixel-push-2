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

// Index-aligned with DIRECTION_NAMES below - direction vector at index i
// corresponds to the direction name at index i.
const DIRECTIONS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
const DIRECTION_NAMES = ["up", "down", "left", "right"];

// One-way floor tiles: passable only when entering while moving in the
// tile's allowed direction. Reimplemented independently from useSokoban.js
// (see file header) - keep in sync with ONE_WAY_DIRECTION there.
const ONE_WAY_DIRECTION = {
  "^": "up",
  v: "down",
  "<": "left",
  ">": "right",
};

function parseGrid(grid) {
  const walls = new Set();
  const targets = new Set();
  const boxes = new Set();
  const oneWays = new Map();
  let player = null;

  grid.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      const key = `${r},${c}`;
      if (ch === "#") walls.add(key);
      if (ch === "." || ch === "*" || ch === "+") targets.add(key);
      if (ch === "$" || ch === "*") boxes.add(key);
      if (ch === "@" || ch === "+") player = key;
      if (ONE_WAY_DIRECTION[ch]) oneWays.set(key, ONE_WAY_DIRECTION[ch]);
    });
  });

  return { walls, targets, boxes, player, oneWays };
}

function isBlockedByOneWay(oneWays, destination, direction) {
  const allowed = oneWays.get(destination);
  return allowed !== undefined && allowed !== direction;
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

// Wall offsets for the two perpendicular sides of each of the 4 corner
// orientations a box can be pinned into (up+left, up+right, down+left,
// down+right). A box is corner-deadlocked if walls occupy both sides of
// any one of these pairs - it can never be pushed in any direction again.
const CORNER_WALL_PAIRS = [
  [
    [-1, 0],
    [0, -1],
  ],
  [
    [-1, 0],
    [0, 1],
  ],
  [
    [1, 0],
    [0, -1],
  ],
  [
    [1, 0],
    [0, 1],
  ],
];

/**
 * A box on a non-target tile with walls on both perpendicular sides of any
 * corner (e.g. wall above AND wall to the left) can never be pushed again in
 * any direction - a permanent deadlock. Boxes already on a target are exempt:
 * a corner tile that is a target is a legitimate (often required) resting
 * place, not a dead end.
 */
function hasCornerDeadlock(boxPos, walls, targets) {
  if (targets.has(boxPos)) return false;

  const [r, c] = boxPos.split(",").map(Number);
  return CORNER_WALL_PAIRS.some(([[dr1, dc1], [dr2, dc2]]) =>
    walls.has(`${r + dr1},${c + dc1}`) && walls.has(`${r + dr2},${c + dc2}`)
  );
}

function isWallRowContiguous(row, cols, walls) {
  for (let c = 0; c < cols; c++) {
    if (!walls.has(`${row},${c}`)) return false;
  }
  return true;
}

function isWallColContiguous(col, rows, walls) {
  for (let r = 0; r < rows; r++) {
    if (!walls.has(`${r},${col}`)) return false;
  }
  return true;
}

/**
 * A box against a wall can only ever be pushed *along* that wall, never
 * toward it (blocked by the wall itself) or away from it (the player can
 * never stand on the wall side to push from). So if the wall segment runs
 * the full width/height of the grid (no gap the box could later be diverted
 * through), the box is permanently confined to that single row (wall
 * above/below) or column (wall left/right). If no target exists anywhere in
 * that row/column, it can never be solved.
 *
 * The full-span contiguity check is required for soundness: a wall with a
 * gap elsewhere in the row/column doesn't confine the box at all, since it
 * could be pushed along the wall to the gap and then diverted through it.
 * Boxes already on a target are exempt, same rationale as corner deadlock.
 */
function hasWallLineDeadlock(boxPos, walls, targets, rows, cols) {
  if (targets.has(boxPos)) return false;

  const [r, c] = boxPos.split(",").map(Number);

  const wallAbove = walls.has(`${r - 1},${c}`) && isWallRowContiguous(r - 1, cols, walls);
  const wallBelow = walls.has(`${r + 1},${c}`) && isWallRowContiguous(r + 1, cols, walls);
  if (wallAbove || wallBelow) {
    let rowHasTarget = false;
    for (let cc = 0; cc < cols; cc++) {
      if (targets.has(`${r},${cc}`)) {
        rowHasTarget = true;
        break;
      }
    }
    if (!rowHasTarget) return true;
  }

  const wallLeft = walls.has(`${r},${c - 1}`) && isWallColContiguous(c - 1, rows, walls);
  const wallRight = walls.has(`${r},${c + 1}`) && isWallColContiguous(c + 1, rows, walls);
  if (wallLeft || wallRight) {
    let colHasTarget = false;
    for (let rr = 0; rr < rows; rr++) {
      if (targets.has(`${rr},${c}`)) {
        colHasTarget = true;
        break;
      }
    }
    if (!colHasTarget) return true;
  }

  return false;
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
  const { walls, targets, boxes, player, oneWays } = parseGrid(grid);
  const rows = grid.length;
  const cols = Math.max(...grid.map((row) => row.length));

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

    for (let i = 0; i < DIRECTIONS.length; i++) {
      const [dr, dc] = DIRECTIONS[i];
      const direction = DIRECTION_NAMES[i];
      const nextPlayer = `${pr + dr},${pc + dc}`;
      if (walls.has(nextPlayer)) continue;
      if (isBlockedByOneWay(oneWays, nextPlayer, direction)) continue;

      let nextBoxes = curBoxes;
      if (curBoxes.has(nextPlayer)) {
        const nextBoxPos = `${pr + 2 * dr},${pc + 2 * dc}`;
        if (walls.has(nextBoxPos) || curBoxes.has(nextBoxPos)) continue;
        if (isBlockedByOneWay(oneWays, nextBoxPos, direction)) continue;
        if (hasCornerDeadlock(nextBoxPos, walls, targets)) continue;
        if (hasWallLineDeadlock(nextBoxPos, walls, targets, rows, cols)) continue;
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

  it("reports a level solvable when a one-way tile is entered in its allowed direction", () => {
    // 'v' only passable moving down. Player pushes the box straight down
    // through the 'v' tile onto the target below - the push direction (down)
    // matches the tile's allowed direction, so it's not blocked.
    const grid = ["#####", "#@  #", "#$  #", "#v  #", "#.  #", "#####"];
    expect(isSolvable(grid)).toBe(true);
  });

  it("reports a level unsolvable when a box push is blocked by a mismatched one-way tile", () => {
    // '<' only passable moving left; pushing the box right onto it is blocked.
    const grid = ["#######", "#@$<. #", "#######"];
    expect(isSolvable(grid)).toBe(false);
  });
});

describe("deadlock pruning", () => {
  describe("hasCornerDeadlock", () => {
    it("flags a box with walls on two perpendicular adjacent sides (top-left corner)", () => {
      const { walls, targets } = parseGrid(["#####", "#$  #", "#   #", "#####"]);
      expect(hasCornerDeadlock("1,1", walls, targets)).toBe(true);
    });

    it("flags a box in each of the four corner orientations", () => {
      // top-right, bottom-left, bottom-right corners of a 3x3 open room.
      const { walls } = parseGrid(["#####", "#   #", "#   #", "#   #", "#####"]);
      const targets = new Set();
      expect(hasCornerDeadlock("1,3", walls, targets)).toBe(true); // top-right
      expect(hasCornerDeadlock("3,1", walls, targets)).toBe(true); // bottom-left
      expect(hasCornerDeadlock("3,3", walls, targets)).toBe(true); // bottom-right
    });

    it("does not flag a box adjacent to only one wall (no perpendicular wall)", () => {
      const { walls, targets } = parseGrid(["#####", "#   #", "#$  #", "#   #", "#####"]);
      // Position (2,1) has a wall to its left (2,0), but floor above (1,1)
      // and below (3,1) - only one wall side, not a corner.
      expect(hasCornerDeadlock("2,1", walls, targets)).toBe(false);
    });

    it("does not flag a corner tile that is itself a target", () => {
      const { walls, targets } = parseGrid(["#####", "#$  #", "#   #", "#####"]);
      targets.add("1,1");
      expect(hasCornerDeadlock("1,1", walls, targets)).toBe(false);
    });
  });

  describe("hasWallLineDeadlock", () => {
    it("flags a box against a full-span wall whose row has no target anywhere", () => {
      const grid = ["#####", "# $ #", "#   #", "#####"];
      const { walls, targets } = parseGrid(grid);
      // Box at (1,2): wall directly above at (0,2) spans the full grid
      // width, and row 1 has no target anywhere - permanently confined.
      expect(hasWallLineDeadlock("1,2", walls, targets, grid.length, 5)).toBe(true);
    });

    it("does not flag a box against a wall when its row contains a target", () => {
      const grid = ["######", "# $ .#", "#    #", "######"];
      const { walls, targets } = parseGrid(grid);
      expect(hasWallLineDeadlock("1,2", walls, targets, grid.length, 6)).toBe(false);
    });

    it("does not flag a box on a target tile even though its row has no other target", () => {
      const grid = ["#####", "# $ #", "#   #", "#####"];
      const { walls, targets } = parseGrid(grid);
      targets.add("1,2");
      expect(hasWallLineDeadlock("1,2", walls, targets, grid.length, 5)).toBe(false);
    });

    it("does not flag a box adjacent to a wall that has a gap elsewhere in that row/column", () => {
      // The wall directly above the box's row has a gap at column 4, so the
      // box is not actually confined to this row - it could be pushed along
      // the wall to the gap and diverted upward through it onto the target.
      // Flagging this as a deadlock would be a false positive.
      const grid = ["#########", "#   .   #", "#### ####", "#  $    #"];
      const { walls, targets } = parseGrid(grid);
      expect(hasWallLineDeadlock("3,3", walls, targets, grid.length, 9)).toBe(false);
    });
  });

  describe("isSolvable integration", () => {
    it("reports unsolvable when the only reachable configuration corners a box (not a target)", () => {
      const grid = ["#####", "#$  #", "#  .#", "#@  #", "#####"];
      expect(isSolvable(grid)).toBe(false);
    });

    it("reports solvable when a box is pushed into a corner tile that IS the target", () => {
      const grid = ["#####", "#.  #", "#$  #", "#@  #", "#####"];
      // Pushing the box up twice lands it on (1,1), a target that also
      // happens to be a geometric corner - must not be pruned as a deadlock.
      expect(isSolvable(grid)).toBe(true);
    });

    it("does not prune a box merely adjacent to one wall, away from a corner", () => {
      const grid = ["######", "# $ .#", "#    #", "#  @ #", "######"];
      // Box at (1,2) is adjacent to the wall above only (no perpendicular
      // wall to either side) and must be pushed rightward along that wall
      // to the target - solvable, and must not be discarded as a deadlock.
      expect(isSolvable(grid)).toBe(true);
    });

    it("still finds a solution when one branch pushes a box into a dead-end corner but another path wins", () => {
      const grid = [
        "#######",
        "#     #",
        "# $   #",
        "#   . #",
        "#@    #",
        "#######",
      ];
      // The player could carelessly push the box at (2,1) into the top-left
      // corner deadlock; pruning that branch must not stop the solver from
      // finding the legitimate push toward the target at (3,4).
      expect(isSolvable(grid)).toBe(true);
    });

    it("reports unsolvable when a box is confined to a target-less row by a full-span wall", () => {
      const grid = ["######", "# $  #", "#   .#", "#@   #", "######"];
      // Box at (1,2) sits directly under the full-width top border wall
      // (row 0) and the only target is in row 2 - the box can only ever
      // slide along row 1, which has no target, so it's unsolvable.
      expect(isSolvable(grid)).toBe(false);
    });

    it("reports solvable when a wall above a box has a gap letting it reach a target in another row", () => {
      const grid = ["#########", "#   .   #", "#### ####", "#  $    #", "#   @   #"];
      // Row 2's wall has a single-column gap at column 4; the box must slide
      // along row 3 to align under that gap, then be pushed up through it
      // onto the target in row 1. Must not be pruned as a wall-line deadlock.
      expect(isSolvable(grid)).toBe(true);
    });
  });
});

describe("levels.js - solvability", () => {
  it("defines exactly 10 levels", () => {
    expect(levels.length).toBe(10);
  });

  it.each(levels.map((level, index) => ({ index, level })))(
    "level $index ($level.name) is solvable",
    ({ level }) => {
      expect(isSolvable(level.grid)).toBe(true);
    }
  );
});
