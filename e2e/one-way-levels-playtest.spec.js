import { test, expect } from "@playwright/test";

/**
 * Real-browser playtest of the two levels introducing the one-way tile
 * mechanic: "One Way Out" (index 8) and "No Turning Back" (index 9), the
 * last two levels in the game. Both appear correctly in the level select
 * grid, render their one-way tile with the expected directional styling,
 * and are solvable/winnable end-to-end via keyboard input alone.
 *
 * As with new-levels-playtest.spec.js, the move sequences below were
 * derived by manually playtesting the levels in a live browser (independently
 * hand-traced against the grid, then confirmed against a BFS solve), not by
 * importing the solver used in levels.solvable.test.js - a false-positive
 * "solvable" verdict from a buggy solver would still be caught here, since an
 * actual playthrough either wins or it doesn't.
 */

function collectConsoleErrors(page) {
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

test.describe("Level select shows the two one-way-tile levels", () => {
  test("One Way Out and No Turning Back appear as levels 9 and 10", async ({ page }) => {
    const errors = collectConsoleErrors(page);

    await page.goto("/");
    await expect(page.locator(".level-select")).toBeVisible();

    const cards = page.locator(".level-card");
    await expect(cards).toHaveCount(10);
    await expect(cards.nth(8)).toContainText("One Way Out");
    await expect(cards.nth(9)).toContainText("No Turning Back");

    expect(errors).toEqual([]);
  });
});

test.describe("One Way Out is playable end-to-end", () => {
  test("pushing the box down through the one-way tile onto the target wins", async ({
    page,
  }) => {
    const errors = collectConsoleErrors(page);

    await page.goto("/");
    await page.locator(".level-card").nth(8).click();
    await expect(page.locator(".game")).toBeVisible();
    await expect(page.locator(".hud-title")).toHaveText("One Way Out");

    // Grid:
    // 0 #####
    // 1 #@  #
    // 2 #$  #
    // 3 #v  #
    // 4 #.  #
    // 5 #####
    // Player (1,1), box (2,1), one-way "down only" tile at (3,1), target (4,1).
    // The one-way tile only blocks entry against its arrow - entering while
    // moving down (the direction the box must travel) is allowed - so the
    // level is a straight two-push solve down the column.
    await expect(page.locator(".tile-oneway-down")).toBeVisible();

    const moves = [
      "ArrowDown", // push box (2,1) -> (3,1), entering the one-way tile moving down
      "ArrowDown", // push box (3,1) -> (4,1) == target
    ];

    for (const key of moves) {
      await page.keyboard.press(key);
    }

    await expect(page.locator(".hud-moves")).toHaveText(`Moves: ${moves.length}`);
    await expect(page.locator(".overlay")).toBeVisible();
    await expect(page.locator(".overlay-title")).toHaveText("Level Complete!");
    await expect(page.locator(".sprite-box-on-target")).toBeVisible();

    await page.screenshot({ path: "e2e/screenshots/one-way-out-solved.png" });

    expect(errors).toEqual([]);
  });
});

test.describe("No Turning Back is playable end-to-end", () => {
  test("pushing the box up through the one-way chimney onto the target wins", async ({
    page,
  }) => {
    const errors = collectConsoleErrors(page);

    await page.goto("/");
    await page.locator(".level-card").nth(9).click();
    await expect(page.locator(".game")).toBeVisible();
    await expect(page.locator(".hud-title")).toHaveText("No Turning Back");

    // Grid:
    // 0 #######
    // 1 #.    #
    // 2 #     #
    // 3 #     #
    // 4 # ### #
    // 5 #^#####
    // 6 # ### #
    // 7 #     #
    // 8 #$    #
    // 9 #  @  #
    // Box (8,1), player (9,3), target (1,1). Column 1 is the only vertical
    // passage through the row-4/row-6 wall segments, and row 5 of that
    // passage is a one-way "up only" tile - the box can be pushed up through
    // it but (per the level's name) never pushed back down again.
    await expect(page.locator(".tile-oneway-up")).toBeVisible();

    const moves = [
      "ArrowLeft", // (9,3) -> (9,2)
      "ArrowLeft", // (9,2) -> (9,1), lined up under the box
      "ArrowUp", // push box (8,1) -> (7,1)
      "ArrowUp", // push box (7,1) -> (6,1)
      "ArrowUp", // push box (6,1) -> (5,1), entering the one-way tile moving up
      "ArrowUp", // push box (5,1) -> (4,1), leaving the one-way tile
      "ArrowUp", // push box (4,1) -> (3,1)
      "ArrowUp", // push box (3,1) -> (2,1)
      "ArrowUp", // push box (2,1) -> (1,1) == target
    ];

    for (const key of moves) {
      await page.keyboard.press(key);
    }

    await expect(page.locator(".hud-moves")).toHaveText(`Moves: ${moves.length}`);
    await expect(page.locator(".overlay")).toBeVisible();
    await expect(page.locator(".overlay-title")).toHaveText("Level Complete!");
    await expect(page.locator(".sprite-box-on-target")).toBeVisible();

    // This is the last level in the game, so the win overlay must not offer
    // a "Next Level" button - only a way back to the menu.
    await expect(page.getByRole("button", { name: "Next Level →" })).not.toBeVisible();
    await expect(page.getByRole("button", { name: "Menu" }).last()).toBeVisible();

    await page.screenshot({ path: "e2e/screenshots/no-turning-back-solved.png" });

    expect(errors).toEqual([]);
  });

  test("d-pad clicks solve the level identically to keyboard input", async ({ page }) => {
    const errors = collectConsoleErrors(page);

    await page.goto("/");
    await page.locator(".level-card").nth(9).click();
    await expect(page.locator(".game")).toBeVisible();

    const clicks = [
      ".dpad-left",
      ".dpad-left",
      ".dpad-up",
      ".dpad-up",
      ".dpad-up",
      ".dpad-up",
      ".dpad-up",
      ".dpad-up",
      ".dpad-up",
    ];

    for (const selector of clicks) {
      await page.locator(selector).click();
    }

    await expect(page.locator(".hud-moves")).toHaveText(`Moves: ${clicks.length}`);
    await expect(page.locator(".overlay-title")).toHaveText("Level Complete!");

    expect(errors).toEqual([]);
  });
});
