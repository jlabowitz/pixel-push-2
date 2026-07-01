import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Game } from "./Game";

const level = {
  name: "Warm-Up",
  grid: ["#####", "#@$.#", "#####"],
};

// A roomier level where the player has open floor to its left, so a "left"
// move is valid but doesn't push the box onto the target (i.e. doesn't win).
// Used by tests that need a non-winning move to happen.
const roomyLevel = {
  name: "Roomy",
  grid: ["######", "#.@$.#", "######"],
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

    // onComplete fires immediately on the win, independent of the overlay's
    // presentation delay.
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Level Complete!")).not.toBeInTheDocument();
  });

  it("shows the win overlay ~450ms after the winning move, not immediately", async () => {
    render(
      <Game
        level={level}
        hasNextLevel={false}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={() => {}}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "→" }));

    // Overlay should not be in the DOM right after the winning move.
    expect(screen.queryByText("Level Complete!")).not.toBeInTheDocument();

    expect(await screen.findByText("Level Complete!")).toBeInTheDocument();
  });

  it("lets every enabled HUD and d-pad control be reached via Tab in order", async () => {
    const user = userEvent.setup();
    render(
      <Game
        level={level}
        hasNextLevel={false}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={() => {}}
      />
    );

    // Undo is disabled at start, so it's skipped in the tab order.
    const expectedOrder = [
      screen.getByRole("button", { name: "← Menu" }),
      screen.getByRole("button", { name: "Restart" }),
      screen.getByRole("button", { name: "↑" }),
      screen.getByRole("button", { name: "←" }),
      screen.getByRole("button", { name: "↓" }),
      screen.getByRole("button", { name: "→" }),
    ];

    for (const button of expectedOrder) {
      await user.tab();
      expect(button).toHaveFocus();
    }
  });

  it("activates the Menu button with Enter", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(
      <Game
        level={level}
        hasNextLevel={false}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={onBack}
      />
    );

    screen.getByRole("button", { name: "← Menu" }).focus();
    await user.keyboard("{Enter}");

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("activates the Restart button with Space", async () => {
    const user = userEvent.setup();
    render(
      <Game
        level={roomyLevel}
        hasNextLevel={false}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={() => {}}
      />
    );

    // Make a move so moveCount is nonzero, to prove Restart resets it.
    fireEvent.click(screen.getByRole("button", { name: "←" }));
    expect(screen.getByText("Moves: 1")).toBeInTheDocument();

    screen.getByRole("button", { name: "Restart" }).focus();
    await user.keyboard(" ");

    expect(screen.getByText("Moves: 0")).toBeInTheDocument();
  });

  it("activates Undo with Enter once enabled", async () => {
    const user = userEvent.setup();
    render(
      <Game
        level={roomyLevel}
        hasNextLevel={false}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={() => {}}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "←" }));
    expect(screen.getByText("Moves: 1")).toBeInTheDocument();

    const undoButton = screen.getByRole("button", { name: "Undo" });
    expect(undoButton).toBeEnabled();
    undoButton.focus();
    await user.keyboard("{Enter}");

    expect(screen.getByText("Moves: 0")).toBeInTheDocument();
  });

  it("activates a d-pad direction with Space", async () => {
    const user = userEvent.setup();
    render(
      <Game
        level={roomyLevel}
        hasNextLevel={false}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={() => {}}
      />
    );

    screen.getByRole("button", { name: "←" }).focus();
    await user.keyboard(" ");

    expect(screen.getByText("Moves: 1")).toBeInTheDocument();
  });

  it("moves the player with arrow keys via the window keydown listener", async () => {
    const user = userEvent.setup();
    render(
      <Game
        level={roomyLevel}
        hasNextLevel={false}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={() => {}}
      />
    );

    expect(screen.getByText("Moves: 0")).toBeInTheDocument();

    await user.keyboard("{ArrowLeft}");

    expect(screen.getByText("Moves: 1")).toBeInTheDocument();
  });

  it("pushes a box onto the target and wins via arrow key input", async () => {
    const user = userEvent.setup();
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
    await user.keyboard("{ArrowRight}");

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Level Complete!")).toBeInTheDocument();
  });

  it("moves the player with a WASD key ('a' for left)", async () => {
    const user = userEvent.setup();
    render(
      <Game
        level={roomyLevel}
        hasNextLevel={false}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={() => {}}
      />
    );

    await user.keyboard("a");

    expect(screen.getByText("Moves: 1")).toBeInTheDocument();
  });

  it("ignores keys that aren't in the movement mapping", async () => {
    const user = userEvent.setup();
    render(
      <Game
        level={roomyLevel}
        hasNextLevel={false}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={() => {}}
      />
    );

    await user.keyboard("x");

    expect(screen.getByText("Moves: 0")).toBeInTheDocument();
  });

  it("lets the win overlay's Next Level and Menu buttons be tabbed to and activated", async () => {
    const user = userEvent.setup();
    const onNextLevel = vi.fn();
    const onBack = vi.fn();
    render(
      <Game
        level={level}
        hasNextLevel={true}
        onComplete={() => {}}
        onNextLevel={onNextLevel}
        onBack={onBack}
      />
    );

    // Win the level via the d-pad.
    fireEvent.click(screen.getByRole("button", { name: "→" }));
    expect(await screen.findByText("Level Complete!")).toBeInTheDocument();

    const nextLevelButton = screen.getByRole("button", { name: "Next Level →" });
    const menuButtons = screen.getAllByRole("button", { name: /Menu/ });
    const overlayMenuButton = menuButtons.find((b) => b.textContent === "Menu");

    nextLevelButton.focus();
    expect(nextLevelButton).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onNextLevel).toHaveBeenCalledTimes(1);

    overlayMenuButton.focus();
    expect(overlayMenuButton).toHaveFocus();
    await user.keyboard(" ");
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("traps Tab focus within the win overlay and does not reach background HUD controls", async () => {
    const user = userEvent.setup();
    render(
      <Game
        level={level}
        hasNextLevel={true}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={() => {}}
      />
    );

    // Win the level via the d-pad.
    fireEvent.click(screen.getByRole("button", { name: "→" }));
    expect(await screen.findByText("Level Complete!")).toBeInTheDocument();

    const nextLevelButton = screen.getByRole("button", { name: "Next Level →" });
    const menuButtons = screen.getAllByRole("button", { name: /Menu/ });
    const overlayMenuButton = menuButtons.find((b) => b.textContent === "Menu");

    // The first focusable element in the overlay should receive focus on mount.
    expect(nextLevelButton).toHaveFocus();

    // Tabbing forward from the last overlay button wraps back to the first.
    await user.tab();
    expect(overlayMenuButton).toHaveFocus();
    await user.tab();
    expect(nextLevelButton).toHaveFocus();

    // Shift+Tab from the first overlay button wraps back to the last.
    await user.tab({ shift: true });
    expect(overlayMenuButton).toHaveFocus();
    await user.tab({ shift: true });
    expect(nextLevelButton).toHaveFocus();
  });

  it("calls onBack when Escape is pressed while the win overlay is showing", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(
      <Game
        level={level}
        hasNextLevel={false}
        onComplete={() => {}}
        onNextLevel={() => {}}
        onBack={onBack}
      />
    );

    // Win the level via the d-pad.
    fireEvent.click(screen.getByRole("button", { name: "→" }));
    expect(await screen.findByText("Level Complete!")).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
