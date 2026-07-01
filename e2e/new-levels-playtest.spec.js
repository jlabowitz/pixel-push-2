import { test, expect } from "@playwright/test";

/**
 * Real-browser playtest of the two newly added levels, "Long Way Round" (index 6)
 * and "Crossed Paths" (index 7): both appear correctly in the level select grid,
 * and both are solvable/winnable end-to-end via keyboard input alone.
 *
 * This doubles as an independent confirmation of levels.solvable.test.js's BFS
 * solver verdict for these two levels - the move sequences below were derived by
 * manually playtesting the levels in a live browser, not by importing the solver,
 * so a false-positive "solvable" verdict from a buggy solver would still be caught
 * here (an actual playthrough either wins or it doesn't).
 */

function collectConsoleErrors(page) {
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

test.describe("Level select shows the two new levels", () => {
  test("Long Way Round and Crossed Paths appear as levels 7 and 8", async ({ page }) => {
    const errors = collectConsoleErrors(page);

    await page.goto("/");
    await expect(page.locator(".level-select")).toBeVisible();

    const cards = page.locator(".level-card");
    await expect(cards).toHaveCount(10);
    await expect(cards.nth(6)).toContainText("Long Way Round");
    await expect(cards.nth(7)).toContainText("Crossed Paths");

    expect(errors).toEqual([]);
  });
});

test.describe("Long Way Round is playable end-to-end", () => {
  test("solving the level via keyboard input triggers the win overlay", async ({ page }) => {
    const errors = collectConsoleErrors(page);

    await page.goto("/");
    await page.locator(".level-card").nth(6).click();
    await expect(page.locator(".game")).toBeVisible();
    await expect(page.locator(".hud-title")).toHaveText("Long Way Round");

    // Grid:
    // 0 ###########
    // 1 #         #
    // 2 #  $      #
    // 3 #  ####   #
    // 4 #      #  #
    // 5 #  @   #. #
    // 6 #      #  #
    // 7 #         #
    // 8 ###########
    // Box (2,3), player (5,3), target (5,8).
    // Route the player up and around the wall block to approach the box from
    // the left along row 2, push it right along row 2 to col 8, then push it
    // down column 8 into the target at row 5.
    const moves = [
      "ArrowLeft", // (5,3) -> (5,2)
      "ArrowUp", // (5,2) -> (4,2)
      "ArrowUp", // (4,2) -> (3,2)
      "ArrowUp", // (3,2) -> (2,2)
      "ArrowRight", // push box (2,3) -> (2,4)
      "ArrowRight", // push box (2,4) -> (2,5)
      "ArrowRight", // push box (2,5) -> (2,6)
      "ArrowRight", // push box (2,6) -> (2,7)
      "ArrowRight", // push box (2,7) -> (2,8)
      "ArrowUp", // (2,7) -> (1,7)
      "ArrowRight", // (1,7) -> (1,8)
      "ArrowDown", // push box (2,8) -> (3,8)
      "ArrowDown", // push box (3,8) -> (4,8)
      "ArrowDown", // push box (4,8) -> (5,8) == target
    ];

    for (const key of moves) {
      await page.keyboard.press(key);
    }

    await expect(page.locator(".hud-moves")).toHaveText(`Moves: ${moves.length}`);
    await expect(page.locator(".overlay")).toBeVisible();
    await expect(page.locator(".overlay-title")).toHaveText("Level Complete!");
    await expect(page.locator(".sprite-box-on-target")).toBeVisible();

    await page.screenshot({ path: "e2e/screenshots/long-way-round-solved.png" });

    expect(errors).toEqual([]);
  });
});

test.describe("Crossed Paths is playable end-to-end", () => {
  test("solving the level (3 boxes onto 3 targets) via keyboard triggers the win overlay", async ({
    page,
  }) => {
    const errors = collectConsoleErrors(page);

    await page.goto("/");
    await page.locator(".level-card").nth(7).click();
    await expect(page.locator(".game")).toBeVisible();
    await expect(page.locator(".hud-title")).toHaveText("Crossed Paths");

    // Grid:
    // 0 ###########
    // 1 #         #
    // 2 # $     $ #
    // 3 # #     # #
    // 4 #  .   .  #
    // 5 #    $    #
    // 6 #    .    #
    // 7 #    @    #
    // 8 ###########
    // Boxes at (2,2), (2,8), (5,5); targets at (4,3), (4,7), (6,5); player (7,5).
    const moves = [
      // Step 1: push the middle box (5,5) down onto the target at (6,5).
      "ArrowLeft", // (7,5) -> (7,4)
      "ArrowUp", // (7,4) -> (6,4)
      "ArrowUp", // (6,4) -> (5,4)
      "ArrowUp", // (5,4) -> (4,4)
      "ArrowRight", // (4,4) -> (4,5)
      "ArrowDown", // push box (5,5) -> (6,5) == target

      // Step 2: push the top-left box (2,2) onto the target at (4,3).
      "ArrowUp", // (5,5) -> (4,5)
      "ArrowUp", // (4,5) -> (3,5)
      "ArrowUp", // (3,5) -> (2,5)
      "ArrowUp", // (2,5) -> (1,5)
      "ArrowLeft", // (1,5) -> (1,4)
      "ArrowLeft", // (1,4) -> (1,3)
      "ArrowLeft", // (1,3) -> (1,2)
      "ArrowLeft", // (1,2) -> (1,1)
      "ArrowDown", // (1,1) -> (2,1)
      "ArrowRight", // push box (2,2) -> (2,3)
      "ArrowUp", // (2,2) -> (1,2)
      "ArrowRight", // (1,2) -> (1,3)
      "ArrowDown", // push box (2,3) -> (3,3)
      "ArrowDown", // push box (3,3) -> (4,3) == target

      // Step 3: push the top-right box (2,8) onto the target at (4,7).
      "ArrowUp", // (3,3) -> (2,3)
      "ArrowUp", // (2,3) -> (1,3)
      "ArrowRight", // (1,3) -> (1,4)
      "ArrowRight", // (1,4) -> (1,5)
      "ArrowRight", // (1,5) -> (1,6)
      "ArrowRight", // (1,6) -> (1,7)
      "ArrowRight", // (1,7) -> (1,8)
      "ArrowRight", // (1,8) -> (1,9)
      "ArrowDown", // (1,9) -> (2,9)
      "ArrowLeft", // push box (2,8) -> (2,7)
      "ArrowUp", // (2,8) -> (1,8)
      "ArrowLeft", // (1,8) -> (1,7)
      "ArrowDown", // push box (2,7) -> (3,7)
      "ArrowDown", // push box (3,7) -> (4,7) == target
    ];

    for (const key of moves) {
      await page.keyboard.press(key);
    }

    await expect(page.locator(".hud-moves")).toHaveText(`Moves: ${moves.length}`);
    await expect(page.locator(".overlay")).toBeVisible();
    await expect(page.locator(".overlay-title")).toHaveText("Level Complete!");
    await expect(page.locator(".sprite-box-on-target")).toHaveCount(3);

    await page.screenshot({ path: "e2e/screenshots/crossed-paths-solved.png" });

    expect(errors).toEqual([]);
  });
});
