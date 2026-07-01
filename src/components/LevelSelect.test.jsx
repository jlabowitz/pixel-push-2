import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

  it("lets every level button be reached via Tab in order", async () => {
    const user = userEvent.setup();
    render(
      <LevelSelect
        levels={levels}
        completedLevels={new Set()}
        onSelectLevel={() => {}}
      />
    );

    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBe(levels.length);

    for (const button of buttons) {
      await user.tab();
      expect(button).toHaveFocus();
    }
  });

  it("activates a focused level button with Enter", async () => {
    const user = userEvent.setup();
    const onSelectLevel = vi.fn();
    render(
      <LevelSelect
        levels={levels}
        completedLevels={new Set()}
        onSelectLevel={onSelectLevel}
      />
    );

    const firstButton = screen.getByText(levels[0].name).closest("button");
    firstButton.focus();
    await user.keyboard("{Enter}");

    expect(onSelectLevel).toHaveBeenCalledWith(0);
  });

  it("activates a focused level button with Space", async () => {
    const user = userEvent.setup();
    const onSelectLevel = vi.fn();
    render(
      <LevelSelect
        levels={levels}
        completedLevels={new Set()}
        onSelectLevel={onSelectLevel}
      />
    );

    const secondButton = screen.getByText(levels[1].name).closest("button");
    secondButton.focus();
    await user.keyboard(" ");

    expect(onSelectLevel).toHaveBeenCalledWith(1);
  });
});
