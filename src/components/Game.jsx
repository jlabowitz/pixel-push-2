import { useEffect, useRef, useState } from "react";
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

// How long to hold on the instant box-on-target color change before the win
// overlay mounts, so that feedback reads as sequential rather than everything
// happening at once.
const WIN_OVERLAY_DELAY_MS = 450;

export function Game({ level, hasNextLevel, onComplete, onNextLevel, onBack }) {
  const game = useSokoban(level.grid);
  const overlayRef = useRef(null);
  const [showOverlay, setShowOverlay] = useState(false);
  const [overlayVisible, setOverlayVisible] = useState(false);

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

  // Delay mounting the win overlay so the instant box-on-target feedback has
  // a moment to register before the scrim/card appear, rather than everything
  // popping in at once.
  useEffect(() => {
    if (!game.isWon) {
      setShowOverlay(false);
      return;
    }

    const timeoutId = setTimeout(() => setShowOverlay(true), WIN_OVERLAY_DELAY_MS);
    return () => clearTimeout(timeoutId);
  }, [game.isWon]);

  // Fade the overlay in once it mounts, rather than popping in at full
  // opacity: flip a class on the next frame after mount so the opacity
  // change is a CSS transition rather than the initial paint.
  useEffect(() => {
    if (!showOverlay) {
      setOverlayVisible(false);
      return;
    }

    const rafId = requestAnimationFrame(() => setOverlayVisible(true));
    return () => cancelAnimationFrame(rafId);
  }, [showOverlay]);

  // Focus trap for the win overlay: focus the first control on mount, and
  // keep Tab/Shift+Tab cycling only among the overlay's own buttons so
  // background HUD/board/d-pad controls (dimmed behind the scrim) aren't
  // reachable while it's showing. Escape closes the overlay via onBack,
  // matching standard modal keyboard convention.
  useEffect(() => {
    if (!showOverlay) return;

    const overlay = overlayRef.current;
    if (!overlay) return;

    const getFocusable = () =>
      Array.from(overlay.querySelectorAll("button:not(:disabled)"));

    const focusable = getFocusable();
    focusable[0]?.focus();

    function handleKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        onBack();
        return;
      }

      if (e.key !== "Tab") return;
      const elements = getFocusable();
      if (elements.length === 0) return;

      const first = elements[0];
      const last = elements[elements.length - 1];
      const current = document.activeElement;

      if (e.shiftKey) {
        if (current === first || !elements.includes(current)) {
          e.preventDefault();
          last.focus();
        }
      } else if (current === last || !elements.includes(current)) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showOverlay]);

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
                oneWayDirection={game.oneWays.get(key)}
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

      {showOverlay && (
        <div
          className={`overlay${overlayVisible ? " overlay-visible" : ""}`}
          ref={overlayRef}
        >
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
