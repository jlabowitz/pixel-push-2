import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useSokoban } from "./useSokoban";

// Minimal levels used across tests. Keep these self-contained rather than
// importing from src/levels.js so hook tests don't break if level content
// changes; level-specific behavior (solvability) is covered separately in
// levels.solvable.test.js.

const SIMPLE_GRID = [
  "#####",
  "#@$.#",
  "#####",
];

function setupSimple() {
  return renderHook(() => useSokoban(SIMPLE_GRID));
}

describe("useSokoban - level parsing", () => {
  it("parses walls, targets, boxes, and player position from the grid", () => {
    const { result } = setupSimple();
    const game = result.current;

    expect(game.rows).toBe(3);
    expect(game.cols).toBe(5);

    // Walls: entire border of the 3x5 rectangle.
    expect(game.walls.has("0,0")).toBe(true);
    expect(game.walls.has("0,4")).toBe(true);
    expect(game.walls.has("2,0")).toBe(true);
    expect(game.walls.has("2,4")).toBe(true);

    // Player starts at row 1, col 1.
    expect(game.player).toBe("1,1");

    // Box starts at row 1, col 2.
    expect(game.boxes.has("1,2")).toBe(true);
    expect(game.boxes.size).toBe(1);

    // Target at row 1, col 3.
    expect(game.targets.has("1,3")).toBe(true);
    expect(game.targets.size).toBe(1);
  });

  it("parses combined box-on-target ('*') and player-on-target ('+') cells", () => {
    const grid = ["#####", "#+*.#", "#####"];
    const { result } = renderHook(() => useSokoban(grid));
    const game = result.current;

    // '+' is both player position and a target.
    expect(game.player).toBe("1,1");
    expect(game.targets.has("1,1")).toBe(true);

    // '*' is both a box and a target.
    expect(game.boxes.has("1,2")).toBe(true);
    expect(game.targets.has("1,2")).toBe(true);

    // '.' is a plain target.
    expect(game.targets.has("1,3")).toBe(true);
    expect(game.targets.size).toBe(3);
  });

  it("starts with zero moves, no undo available, and not won (unless trivially solved)", () => {
    const { result } = setupSimple();
    expect(result.current.moveCount).toBe(0);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.isWon).toBe(false);
  });
});

describe("useSokoban - movement", () => {
  it("blocks movement into a wall and leaves state unchanged", () => {
    const { result } = setupSimple();

    act(() => {
      // Player at 1,1; moving left hits the wall at 1,0.
      result.current.move("left");
    });

    expect(result.current.player).toBe("1,1");
    expect(result.current.moveCount).toBe(0);
    expect(result.current.canUndo).toBe(false);
  });

  it("moves the player into an empty floor tile", () => {
    // Includes an uncovered target so isWon is false (a level with zero
    // targets is vacuously "won" and would block all moves).
    const grid = ["#####", "#@ .#", "#####"];
    const { result } = renderHook(() => useSokoban(grid));

    expect(result.current.player).toBe("1,1");

    act(() => {
      result.current.move("right");
    });

    expect(result.current.player).toBe("1,2");
    expect(result.current.moveCount).toBe(1);
    expect(result.current.canUndo).toBe(true);
  });

  it("pushes a box into an empty floor tile when moving toward it", () => {
    const { result } = setupSimple();

    act(() => {
      // Player at 1,1, box at 1,2, target (empty at time of push) at 1,3.
      result.current.move("right");
    });

    expect(result.current.player).toBe("1,2");
    expect(result.current.boxes.has("1,3")).toBe(true);
    expect(result.current.boxes.has("1,2")).toBe(false);
    expect(result.current.moveCount).toBe(1);
  });

  it("blocks pushing a box into a wall", () => {
    // Box immediately to the right of player, with a wall right after the box.
    // An unrelated target elsewhere (unreachable through the wall) ensures
    // isWon is false, so the blocked move below is verified against real
    // wall-collision logic, not a vacuous "already won" short-circuit.
    const wallGrid = ["#######", "#@$#. #", "#######"];
    const { result } = renderHook(() => useSokoban(wallGrid));

    act(() => {
      result.current.move("right");
    });

    // Push should be blocked: player and box remain in place.
    expect(result.current.player).toBe("1,1");
    expect(result.current.boxes.has("1,2")).toBe(true);
    expect(result.current.moveCount).toBe(0);
  });

  it("blocks pushing a box into another box", () => {
    // Trailing target keeps isWon false (see note above).
    const grid = ["#######", "#@$$ .#", "#######"];
    const { result } = renderHook(() => useSokoban(grid));

    act(() => {
      result.current.move("right");
    });

    expect(result.current.player).toBe("1,1");
    expect(result.current.boxes.has("1,2")).toBe(true);
    expect(result.current.boxes.has("1,3")).toBe(true);
    expect(result.current.moveCount).toBe(0);
  });

  it("does not allow moves once the level is won", () => {
    const { result } = setupSimple();

    act(() => {
      result.current.move("right"); // pushes box onto target, wins
    });
    expect(result.current.isWon).toBe(true);

    const playerBeforeExtraMove = result.current.player;
    act(() => {
      result.current.move("left");
    });

    expect(result.current.player).toBe(playerBeforeExtraMove);
    expect(result.current.moveCount).toBe(1);
  });
});

describe("useSokoban - win detection", () => {
  it("is not won on the initial state of a level with an uncovered target", () => {
    const { result } = setupSimple();
    expect(result.current.isWon).toBe(false);
  });

  it("wins immediately after pushing the only box onto the only target", () => {
    const { result } = setupSimple();

    act(() => {
      result.current.move("right"); // pushes the only box onto the only target
    });

    expect(result.current.boxes.has("1,3")).toBe(true);
    expect(result.current.targets.has("1,3")).toBe(true);
    expect(result.current.isWon).toBe(true);
  });

  it("does not report a win while only some targets are covered", () => {
    // Two independent boxes, each with its own target directly to the right,
    // separated by a wall so pushes don't interact with each other.
    const grid = ["############", "#@$.#  $ . #", "############"];
    const { result } = renderHook(() => useSokoban(grid));

    expect(result.current.boxes.has("1,2")).toBe(true);
    expect(result.current.targets.has("1,3")).toBe(true);
    expect(result.current.boxes.has("1,7")).toBe(true);
    expect(result.current.targets.has("1,9")).toBe(true);

    act(() => {
      result.current.move("right"); // pushes box (1,2) onto target (1,3)
    });

    expect(result.current.boxes.has("1,3")).toBe(true);
    // Second target (1,10) still uncovered - overall not won.
    expect(result.current.isWon).toBe(false);
  });

  it("does not win when boxes are on targets but not all targets are covered", () => {
    // One box already on one of two targets; second target still empty.
    const grid = ["######", "#@*  #", "#   .#", "######"];
    const { result } = renderHook(() => useSokoban(grid));

    expect(result.current.targets.size).toBe(2);
    expect(result.current.boxes.size).toBe(1);
    expect(result.current.isWon).toBe(false);
  });

  it("is not vacuously won on a level with zero targets, and still allows movement", () => {
    // No '.', '*', or '+' cells at all, so targets is empty. `every()` on an
    // empty set is vacuously true, which must not be treated as a win -
    // otherwise move()'s `if (isWon) return;` guard blocks all input forever.
    const grid = ["#####", "#@  #", "#####"];
    const { result } = renderHook(() => useSokoban(grid));

    expect(result.current.targets.size).toBe(0);
    expect(result.current.isWon).toBe(false);

    act(() => {
      result.current.move("right");
    });

    expect(result.current.player).toBe("1,2");
    expect(result.current.moveCount).toBe(1);
  });
});

describe("useSokoban - undo", () => {
  it("reverts the last move and decrements the move count", () => {
    const grid = ["#####", "#@ .#", "#####"];
    const { result } = renderHook(() => useSokoban(grid));

    act(() => {
      result.current.move("right");
    });
    expect(result.current.player).toBe("1,2");
    expect(result.current.moveCount).toBe(1);

    act(() => {
      result.current.undo();
    });
    expect(result.current.player).toBe("1,1");
    expect(result.current.moveCount).toBe(0);
    expect(result.current.canUndo).toBe(false);
  });

  it("restores box position when undoing a push", () => {
    const { result } = setupSimple();

    act(() => {
      result.current.move("right"); // pushes box from 1,2 to 1,3
    });
    expect(result.current.boxes.has("1,3")).toBe(true);

    act(() => {
      result.current.undo();
    });
    expect(result.current.boxes.has("1,2")).toBe(true);
    expect(result.current.boxes.has("1,3")).toBe(false);
    expect(result.current.player).toBe("1,1");
    expect(result.current.moveCount).toBe(0);
  });

  it("supports multiple undos in sequence and is a no-op with empty history", () => {
    const grid = ["######", "#@  .#", "######"];
    const { result } = renderHook(() => useSokoban(grid));

    act(() => {
      result.current.move("right");
    });
    act(() => {
      result.current.move("right");
    });
    expect(result.current.player).toBe("1,3");
    expect(result.current.moveCount).toBe(2);

    act(() => {
      result.current.undo();
    });
    expect(result.current.player).toBe("1,2");
    expect(result.current.moveCount).toBe(1);

    act(() => {
      result.current.undo();
    });
    expect(result.current.player).toBe("1,1");
    expect(result.current.moveCount).toBe(0);

    // Extra undo beyond history should be a no-op, not throw or go negative.
    act(() => {
      result.current.undo();
    });
    expect(result.current.player).toBe("1,1");
    expect(result.current.moveCount).toBe(0);
    expect(result.current.canUndo).toBe(false);
  });
});

describe("useSokoban - one-way floor tiles", () => {
  it("parses one-way tile symbols ('^', 'v', '<', '>') as ordinary floor, not walls", () => {
    const grid = ["#####", "#@^v#", "#<> #", "#####"];
    const { result } = renderHook(() => useSokoban(grid));

    expect(result.current.walls.has("1,2")).toBe(false);
    expect(result.current.walls.has("1,3")).toBe(false);
    expect(result.current.walls.has("2,1")).toBe(false);
    expect(result.current.walls.has("2,2")).toBe(false);
  });

  it("blocks the player from entering a one-way tile from a mismatched direction", () => {
    // '^' only passable moving up. Player is above it, so moving down onto
    // it (i.e. entering from above, moving downward) must be blocked.
    const grid = ["#####", "#@  #", "#^  #", "#   #", "#####"];
    const { result } = renderHook(() => useSokoban(grid));

    act(() => {
      result.current.move("down");
    });

    expect(result.current.player).toBe("1,1");
    expect(result.current.moveCount).toBe(0);
    expect(result.current.canUndo).toBe(false);
  });

  it("allows the player onto a one-way tile when moving in the matching direction", () => {
    // '^' passable when moving up. Player below it, moving up onto it.
    const grid = ["#####", "#   #", "#^  #", "#@  #", "#####"];
    const { result } = renderHook(() => useSokoban(grid));

    act(() => {
      result.current.move("up");
    });

    expect(result.current.player).toBe("2,1");
    expect(result.current.moveCount).toBe(1);
  });

  it("allows the player to leave a one-way tile in any direction once standing on it", () => {
    // Player starts standing on a '^' tile (passable moving up). The entry
    // restriction only applies when entering, not while already there /
    // leaving - so moving down (away from the tile) must be allowed even
    // though '^' only permits *entry* while moving up.
    const grid = ["#####", "#   #", "#^  #", "#   #", "#####"];
    const gridWithPlayerOnTile = grid.map((row, r) =>
      r === 2 ? row.replace("^", "@") : row
    );
    const { result } = renderHook(() => useSokoban(gridWithPlayerOnTile));

    expect(result.current.player).toBe("2,1");

    act(() => {
      result.current.move("down");
    });

    expect(result.current.player).toBe("3,1");
    expect(result.current.moveCount).toBe(1);
  });

  it("blocks pushing a box onto a one-way tile from the wrong direction", () => {
    // '>' only passable moving right. Box sits left of it; pushing the box
    // rightward moves the box onto the '>' tile while moving right - matches.
    // To test a mismatch, use '<' (passable moving left) with player pushing
    // the box to the right (entering from the left moving right - mismatch).
    const grid = ["#######", "#@$<  #", "#######"];
    const { result } = renderHook(() => useSokoban(grid));

    act(() => {
      result.current.move("right"); // pushes box from 1,2 toward 1,3 ('<' tile)
    });

    expect(result.current.player).toBe("1,1");
    expect(result.current.boxes.has("1,2")).toBe(true);
    expect(result.current.boxes.has("1,3")).toBe(false);
    expect(result.current.moveCount).toBe(0);
  });

  it("allows pushing a box onto a one-way tile when the push direction matches", () => {
    const grid = ["#######", "#@$>  #", "#######"];
    const { result } = renderHook(() => useSokoban(grid));

    act(() => {
      result.current.move("right"); // pushes box from 1,2 to 1,3 ('>' tile), moving right - matches
    });

    expect(result.current.player).toBe("1,2");
    expect(result.current.boxes.has("1,3")).toBe(true);
    expect(result.current.moveCount).toBe(1);
  });

  it("undoes a move through a one-way tile as a plain inverse, unaffected by the restriction", () => {
    const grid = ["#####", "#   #", "#^  #", "#@  #", "#####"];
    const { result } = renderHook(() => useSokoban(grid));

    act(() => {
      result.current.move("up"); // onto the '^' tile, matching direction
    });
    expect(result.current.player).toBe("2,1");
    expect(result.current.moveCount).toBe(1);

    act(() => {
      result.current.undo();
    });
    expect(result.current.player).toBe("3,1");
    expect(result.current.moveCount).toBe(0);
    expect(result.current.canUndo).toBe(false);
  });
});

describe("useSokoban - restart", () => {
  it("resets player position, boxes, move count, and history to initial state", () => {
    const { result } = setupSimple();

    act(() => {
      result.current.move("right"); // push box onto target, win
    });
    expect(result.current.isWon).toBe(true);
    expect(result.current.moveCount).toBe(1);

    act(() => {
      result.current.restart();
    });

    expect(result.current.player).toBe("1,1");
    expect(result.current.boxes.has("1,2")).toBe(true);
    expect(result.current.moveCount).toBe(0);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.isWon).toBe(false);
  });
});
