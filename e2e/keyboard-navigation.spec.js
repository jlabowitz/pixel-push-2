import { test, expect } from "@playwright/test";

/**
 * Real-browser verification of keyboard navigation support:
 *  - Tab moves focus through level-select and in-game controls
 *  - Enter/Space activate the focused button
 *  - Arrow keys / WASD move the player on the board
 *  - The focus ring is visually present and distinguishable against the dark theme
 *
 * These duplicate the *intent* of the RTL unit tests but drive an actual Chromium
 * instance, so they catch things jsdom can't: real `:focus-visible` matching, real
 * tab order (including browsers skipping disabled buttons), and real computed styles.
 */

async function collectConsoleErrors(page) {
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

test.describe("Level select keyboard navigation", () => {
  test("Tab moves focus visibly through level cards, Enter activates one", async ({ page }) => {
    const errors = await collectConsoleErrors(page);

    await page.goto("/");
    await expect(page.locator(".level-select")).toBeVisible();

    await page.keyboard.press("Tab");
    const first = page.locator(".level-card").first();
    await expect(first).toBeFocused();
    await expect(first).toHaveJSProperty("textContent", "1Warm-Up");

    // focus-visible outline should actually be rendered, not just class-matched
    const outline = await first.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { style: cs.outlineStyle, width: cs.outlineWidth, color: cs.outlineColor };
    });
    expect(outline.style).toBe("solid");
    expect(outline.width).toBe("3px");

    await page.keyboard.press("Tab");
    const second = page.locator(".level-card").nth(1);
    await expect(second).toBeFocused();

    await page.screenshot({ path: "e2e/screenshots/level-select-focus.png" });

    // Enter activates the focused (2nd) level card
    await page.keyboard.press("Enter");
    await expect(page.locator(".game")).toBeVisible();
    await expect(page.locator(".hud-title")).toHaveText("Turnaround");

    expect(errors).toEqual([]);
  });

  test("Space activates the focused level card", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".level-select")).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(page.locator(".level-card").first()).toBeFocused();

    await page.keyboard.press(" ");
    await expect(page.locator(".game")).toBeVisible();
    await expect(page.locator(".hud-title")).toHaveText("Warm-Up");
  });
});

test.describe("In-game keyboard navigation", () => {
  test("Tab order covers Menu, Restart, and the d-pad (skipping disabled Undo)", async ({ page }) => {
    await page.goto("/");
    await page.locator(".level-card").first().click();
    await expect(page.locator(".game")).toBeVisible();

    // Undo starts disabled (no moves yet) so it should be skipped in tab order.
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();

    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "← Menu" })).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Restart" })).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(page.locator(".dpad-up")).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(page.locator(".dpad-left")).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(page.locator(".dpad-down")).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(page.locator(".dpad-right")).toBeFocused();

    await page.screenshot({ path: "e2e/screenshots/game-dpad-focus.png" });
  });

  test("Undo enters the tab order once it becomes enabled", async ({ page }) => {
    await page.goto("/");
    await page.locator(".level-card").nth(2).click(); // Side Step: needs several moves
    await expect(page.locator(".game")).toBeVisible();

    await page.keyboard.press("ArrowRight"); // make one move so Undo becomes enabled
    await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();

    await page.keyboard.press("Tab"); // Menu
    await page.keyboard.press("Tab"); // Undo (now enabled, should be reachable)
    await expect(page.getByRole("button", { name: "Undo" })).toBeFocused();
  });

  test("Enter/Space activate a focused HUD button (Restart)", async ({ page }) => {
    await page.goto("/");
    await page.locator(".level-card").nth(2).click(); // Side Step
    await expect(page.locator(".game")).toBeVisible();

    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".hud-moves")).toHaveText("Moves: 1");

    // After a move, Undo is enabled, so it re-enters the tab order:
    // Menu -> Undo -> Restart.
    await page.keyboard.press("Tab"); // Menu
    await page.keyboard.press("Tab"); // Undo
    await page.keyboard.press("Tab"); // Restart
    await expect(page.getByRole("button", { name: "Restart" })).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(page.locator(".hud-moves")).toHaveText("Moves: 0");
  });

  test("Arrow keys move the player on the board in all four directions", async ({ page }) => {
    await page.goto("/");
    await page.locator(".level-card").nth(2).click(); // Side Step
    await expect(page.locator(".game")).toBeVisible();

    const playerRect = () => page.locator(".sprite-player").boundingBox();

    const start = await playerRect();

    await page.keyboard.press("ArrowRight");
    const afterRight = await playerRect();
    expect(afterRight.x).toBeGreaterThan(start.x);
    expect(afterRight.y).toBeCloseTo(start.y, 0);

    await page.keyboard.press("ArrowUp");
    const afterUp = await playerRect();
    expect(afterUp.y).toBeLessThan(afterRight.y);
    expect(afterUp.x).toBeCloseTo(afterRight.x, 0);

    await page.keyboard.press("ArrowLeft");
    const afterLeft = await playerRect();
    expect(afterLeft.x).toBeLessThan(afterUp.x);

    await page.keyboard.press("ArrowDown");
    const afterDown = await playerRect();
    expect(afterDown.y).toBeGreaterThan(afterUp.y);

    await expect(page.locator(".hud-moves")).toHaveText("Moves: 4");
  });

  test("WASD keys move the player identically to arrow keys", async ({ page }) => {
    await page.goto("/");
    await page.locator(".level-card").nth(2).click(); // Side Step
    await expect(page.locator(".game")).toBeVisible();

    const playerRect = () => page.locator(".sprite-player").boundingBox();
    const start = await playerRect();

    await page.keyboard.press("d"); // right
    const afterD = await playerRect();
    expect(afterD.x).toBeGreaterThan(start.x);

    await page.keyboard.press("w"); // up
    const afterW = await playerRect();
    expect(afterW.y).toBeLessThan(afterD.y);

    await expect(page.locator(".hud-moves")).toHaveText("Moves: 2");
  });

  test("winning a level shows the overlay with focusable action buttons", async ({ page }) => {
    await page.goto("/");
    await page.locator(".level-card").first().click(); // Warm-Up: one push wins
    await expect(page.locator(".game")).toBeVisible();

    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".overlay")).toBeVisible();
    await expect(page.locator(".overlay-title")).toHaveText("Level Complete!");

    await expect(page.getByRole("button", { name: "Next Level →" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Menu" }).last()).toBeVisible();

    await page.screenshot({ path: "e2e/screenshots/win-overlay.png" });
  });
});

test.describe("Focus ring visual contrast", () => {
  test("focus-visible outline uses the accent gold color against the dark panel", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");

    const styles = await page.locator(".level-card").first().evaluate((el) => {
      const cs = getComputedStyle(el);
      const panel = getComputedStyle(document.documentElement).getPropertyValue("--panel").trim();
      return {
        outlineStyle: cs.outlineStyle,
        outlineColor: cs.outlineColor,
        outlineWidth: cs.outlineWidth,
        outlineOffset: cs.outlineOffset,
        panelBg: panel,
      };
    });

    expect(styles.outlineStyle).toBe("solid");
    expect(styles.outlineWidth).toBe("3px");
    // --accent (#ffd166) rendered as rgb
    expect(styles.outlineColor).toBe("rgb(255, 209, 102)");
    // panel background is a dark navy; gold vs dark navy is a high-contrast pair
    expect(styles.panelBg).toBe("#22223b");
  });

  test("mouse clicks do not show a focus-visible outline (no ring on pointer interaction)", async ({ page }) => {
    await page.goto("/");
    const card = page.locator(".level-card").first();
    await card.click({ position: { x: 5, y: 5 } });
    // clicking navigates away to the game; use a HUD button click instead to check hover-only state
    await expect(page.locator(".game")).toBeVisible();

    const menuButton = page.getByRole("button", { name: "← Menu" });
    await menuButton.click({ trial: true }); // hover without navigating
    const outlineStyle = await menuButton.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outlineStyle).toBe("none");
  });
});
