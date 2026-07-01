import { useMemo, useState } from "react";

const DIRECTIONS = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

function parseLevel(grid) {
  const walls = new Set();
  const targets = new Set();
  const boxes = new Set();
  let player = null;
  let rows = grid.length;
  let cols = Math.max(...grid.map((row) => row.length));

  grid.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      const key = `${r},${c}`;
      if (ch === "#") walls.add(key);
      if (ch === "." || ch === "*" || ch === "+") targets.add(key);
      if (ch === "$" || ch === "*") boxes.add(key);
      if (ch === "@" || ch === "+") player = key;
    });
  });

  return { walls, targets, boxes, player, rows, cols };
}

function snapshot(state) {
  return { player: state.player, boxes: new Set(state.boxes) };
}

export function useSokoban(grid) {
  const parsed = useMemo(() => parseLevel(grid), [grid]);
  const [state, setState] = useState(() => snapshot(parsed));
  const [history, setHistory] = useState([]);
  const [moveCount, setMoveCount] = useState(0);

  const isWon = useMemo(
    () =>
      parsed.targets.size > 0 &&
      [...parsed.targets].every((t) => state.boxes.has(t)),
    [parsed.targets, state.boxes]
  );

  function move(direction) {
    if (isWon) return;
    const [dr, dc] = DIRECTIONS[direction];
    const [pr, pc] = state.player.split(",").map(Number);
    const nextPlayer = `${pr + dr},${pc + dc}`;

    if (parsed.walls.has(nextPlayer)) return;

    let nextBoxes = state.boxes;
    if (state.boxes.has(nextPlayer)) {
      const nextBoxPos = `${pr + 2 * dr},${pc + 2 * dc}`;
      if (parsed.walls.has(nextBoxPos) || state.boxes.has(nextBoxPos)) return;
      nextBoxes = new Set(state.boxes);
      nextBoxes.delete(nextPlayer);
      nextBoxes.add(nextBoxPos);
    }

    setHistory((h) => [...h, snapshot(state)]);
    setState({ player: nextPlayer, boxes: nextBoxes });
    setMoveCount((m) => m + 1);
  }

  function undo() {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setState(prev);
    setMoveCount((m) => Math.max(0, m - 1));
  }

  function restart() {
    setState(snapshot(parsed));
    setHistory([]);
    setMoveCount(0);
  }

  return {
    rows: parsed.rows,
    cols: parsed.cols,
    walls: parsed.walls,
    targets: parsed.targets,
    boxes: state.boxes,
    player: state.player,
    moveCount,
    isWon,
    canUndo: history.length > 0,
    move,
    undo,
    restart,
  };
}
