import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Game } from "./Game";

const level = {
  name: "Warm-Up",
  grid: ["#####", "#@$.#", "#####"],
};

describe("Game", () => {
  it("renders a board with the correct number of tiles for the level", () => {
    const { container } = render(
      <Game
        level={level}
        hasNextLevel={false}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={() => {}}
      />
    );

    // 3 rows x 5 cols grid.
    expect(container.querySelectorAll(".tile")).toHaveLength(15);
    expect(screen.getByText(level.name)).toBeInTheDocument();
    expect(screen.getByText("Moves: 0")).toBeInTheDocument();
  });

  it("disables Undo until a move has been made", () => {
    render(
      <Game
        level={level}
        hasNextLevel={false}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={() => {}}
      />
    );

    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
  });

  it("calls onComplete when the level is won via the d-pad", () => {
    const onComplete = vi.fn();
    render(
      <Game
        level={level}
        hasNextLevel={false}
        onComplete={onComplete}
        onNextLevel={() => {}}
        onBack={() => {}}
      />
    );

    // Pushing right moves the box from (1,2) onto the target at (1,3), winning.
    fireEvent.click(screen.getByRole("button", { name: "→" }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Level Complete!")).toBeInTheDocument();
  });
});
