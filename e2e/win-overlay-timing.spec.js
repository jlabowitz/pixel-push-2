import { test, expect } from "@playwright/test";

/**
 * Real-browser verification of the win-state presentation sequence:
 *  1. Immediately after the winning move, the box-on-target color change is
 *     visible but the overlay/scrim has not appeared yet (board fully visible).
 *  2. ~450ms later the overlay mounts and fades in over ~200ms.
 *  3. Once shown, the overlay uses a light scrim (not the old opaque one) so
 *     the solved board stays legible behind it.
 *
 * These duplicate the *intent* of the Game.test.jsx RTL timing tests but drive
 * an actual Chromium instance to verify real computed opacity/CSS transitions
 * and visual legibility, which jsdom can't check.
 */

function collectConsoleErrors(page) {
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

test.describe("Win overlay presentation timing", () => {
  test("solved board shows instantly with no overlay, then a dim overlay fades in ~450ms later", async ({
    page,
  }) => {
    const errors = collectConsoleErrors(page);

    await page.goto("/");
    await page.locator(".level-card").first().click(); // Warm-Up: one push wins
    await expect(page.locator(".game")).toBeVisible();

    const winMoveTime = Date.now();
    await page.keyboard.press("ArrowRight");

    // --- Step 1: immediately after the winning move ---
    // The box-on-target color swap is instant and the board must be visible
    // with no overlay mounted yet at all.
    await expect(page.locator(".sprite-box-on-target")).toBeVisible();
    expect(await page.locator(".overlay").count()).toBe(0);
    await page.screenshot({ path: "e2e/screenshots/win-instant-no-overlay.png" });

    // --- Step 2: overlay mounts around WIN_OVERLAY_DELAY_MS (450ms) later ---
    // It should not appear before that delay. Wait only for whatever time is
    // left of a safe pre-delay margin (accounting for time already spent on
    // the assertions/screenshot above), then re-check the DOM once, so the
    // check reflects this instant rather than an auto-retrying expectation.
    const safeMarginMs = 300;
    const elapsed = Date.now() - winMoveTime;
    const remaining = safeMarginMs - elapsed;
    if (remaining > 0) await page.waitForTimeout(remaining);
    expect(await page.locator(".overlay").count()).toBe(0);

    // It must appear well within the 450ms delay + generous margin for the
    // 200ms fade to at least begin.
    await expect(page.locator(".overlay")).toBeVisible({ timeout: 1000 });
    await expect(page.locator(".overlay")).toHaveClass(/overlay-visible/, { timeout: 500 });

    // The opacity transition (200ms) runs after the "overlay-visible" class
    // is applied; poll computed opacity until the fade settles at 1 rather
    // than reading it mid-transition.
    await expect
      .poll(
        async () =>
          Number(
            await page.locator(".overlay").evaluate((el) => getComputedStyle(el).opacity)
          ),
        { timeout: 1000 }
      )
      .toBeCloseTo(1, 1);

    // --- Step 3: dim scrim should keep the board legible behind it ---
    const backgroundColor = await page
      .locator(".overlay")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(backgroundColor).toBe("rgba(0, 0, 0, 0.35)");

    // The board and its solved box are still present/visible in the DOM
    // behind the overlay (scrim doesn't remove or hide them).
    await expect(page.locator(".board")).toBeVisible();
    await expect(page.locator(".sprite-box-on-target")).toBeVisible();

    await expect(page.locator(".overlay-title")).toHaveText("Level Complete!");
    await page.screenshot({ path: "e2e/screenshots/win-overlay-faded-in.png" });

    expect(errors).toEqual([]);
  });
});
