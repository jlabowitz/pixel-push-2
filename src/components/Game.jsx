import { useEffect } from "react";
import { useSokoban } from "../hooks/useSokoban";
import { Tile } from "./Tile";

const KEY_TO_DIRECTION = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
};

export function Game({ level, hasNextLevel, onComplete, onNextLevel, onBack }) {
  const game = useSokoban(level.grid);

  useEffect(() => {
    function handleKeyDown(e) {
      const direction = KEY_TO_DIRECTION[e.key];
      if (!direction) return;
      e.preventDefault();
      game.move(direction);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  useEffect(() => {
    if (game.isWon) onComplete();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.isWon]);

  return (
    <div className="game">
      <div className="hud">
        <button className="pixel-button" onClick={onBack}>
          ← Menu
        </button>
        <div className="hud-title">{level.name}</div>
        <div className="hud-moves">Moves: {game.moveCount}</div>
        <button className="pixel-button" onClick={game.undo} disabled={!game.canUndo}>
          Undo
        </button>
        <button className="pixel-button" onClick={game.restart}>
          Restart
        </button>
      </div>

      <div
        className="board"
        style={{
          gridTemplateColumns: `repeat(${game.cols}, var(--tile-size))`,
          gridTemplateRows: `repeat(${game.rows}, var(--tile-size))`,
        }}
      >
        {Array.from({ length: game.rows }).map((_, r) =>
          Array.from({ length: game.cols }).map((_, c) => {
            const key = `${r},${c}`;
            const isTarget = game.targets.has(key);
            const isBox = game.boxes.has(key);
            return (
              <Tile
                key={key}
                isWall={game.walls.has(key)}
                isTarget={isTarget}
                isBox={isBox}
                isBoxOnTarget={isBox && isTarget}
                isPlayer={game.player === key}
              />
            );
          })
        )}
      </div>

      <div className="dpad">
        <button className="pixel-button dpad-up" onClick={() => game.move("up")}>
          ↑
        </button>
        <button className="pixel-button dpad-left" onClick={() => game.move("left")}>
          ←
        </button>
        <button className="pixel-button dpad-down" onClick={() => game.move("down")}>
          ↓
        </button>
        <button className="pixel-button dpad-right" onClick={() => game.move("right")}>
          →
        </button>
      </div>

      {game.isWon && (
        <div className="overlay">
          <div className="overlay-card">
            <div className="overlay-title">Level Complete!</div>
            <div className="overlay-subtitle">Moves: {game.moveCount}</div>
            <div className="overlay-actions">
              {hasNextLevel && (
                <button className="pixel-button" onClick={onNextLevel}>
                  Next Level →
                </button>
              )}
              <button className="pixel-button" onClick={onBack}>
                Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
