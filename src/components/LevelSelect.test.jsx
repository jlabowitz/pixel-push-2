import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LevelSelect } from "./LevelSelect";
import { levels } from "../levels";

describe("LevelSelect", () => {
  it("renders a button for every level", () => {
    render(
      <LevelSelect
        levels={levels}
        completedLevels={new Set()}
        onSelectLevel={() => {}}
      />
    );

    levels.forEach((level) => {
      expect(screen.getByText(level.name)).toBeInTheDocument();
    });

    // 6 levels currently defined in src/levels.js.
    expect(screen.getAllByRole("button")).toHaveLength(levels.length);
  });

  it("marks completed levels with a checkmark and calls onSelectLevel with the index", () => {
    const onSelectLevel = vi.fn();
    render(
      <LevelSelect
        levels={levels}
        completedLevels={new Set([0])}
        onSelectLevel={onSelectLevel}
      />
    );

    const firstButton = screen.getByText(levels[0].name).closest("button");
    expect(firstButton).toHaveClass("level-complete");

    fireEvent.click(firstButton);
    expect(onSelectLevel).toHaveBeenCalledWith(0);
  });
});
