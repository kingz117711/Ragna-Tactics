import { test, expect } from '@playwright/test';

// ?login=1 forces the account gate even under Playwright (which would
// otherwise boot straight into the world with the synthetic test session).
// The dev server (scripts/serve.mjs) serves a same-origin /api account
// server, so registration and login work without a deployed Worker.

test('cloud account registers, picks a guild slot, and enters the game', async ({ page }) => {
  await page.goto('/?login=1');
  await expect(page.locator('#login-screen')).toBeVisible();
  await expect(page.locator('#login-title')).toHaveText('Ragna Tactics');
  // No guest or device-profile paths: only cloud register/login.
  await expect(page.locator('[data-login-guest]')).toHaveCount(0);
  await expect(page.locator('[data-login-mode]')).toHaveCount(0);

  await page.locator('[data-login-tab="register"]').click();
  await page.locator('input[name="username"]').fill('Tester1');
  await page.locator('input[name="password"]').fill('secret1');
  await page.locator('input[name="confirm"]').fill('secret1');
  await page.locator('.login-submit').click();

  await expect(page.locator('#login-title')).toHaveText('Choose your guild');
  await expect(page.locator('.guild-slot')).toHaveCount(3);
  await page.locator('[data-guild-enter="1"]').click();

  await expect(page.locator('#loading')).toBeHidden({ timeout: 20000 });
  await expect(page.locator('.character-card')).toHaveCount(2);
  await expect(page.locator('#save-countdown')).toContainText('next');
  // Slot 1 of a named profile uses its own save key, not the legacy one.
  expect(await page.evaluate(() => localStorage.getItem('ragna-tactics:save:v1:tester1:1') !== null)).toBe(true);
  await page.screenshot({ path: 'artifacts/login-game.png' });
});

test('the skip-to-game button boots straight into the game for testing', async ({ page }) => {
  await page.goto('/?login=1');
  await expect(page.locator('#login-screen')).toBeVisible();
  // The testing convenience button is present and labeled.
  await expect(page.locator('[data-login-skip]')).toBeVisible();
  await page.locator('[data-login-skip]').click();
  // Skipping bypasses the account gate and enters the game with the
  // synthetic test session (legacy save keys).
  await expect(page.locator('#loading')).toBeHidden({ timeout: 20000 });
  await expect(page.locator('.character-card')).toHaveCount(2);
});

test('a normal account has no GM tools, the GM account does', async ({ page }) => {
  await page.goto('/?login=1');
  await expect(page.locator('#login-screen')).toBeVisible();
  // The GM console is never offered on the login screen.
  await expect(page.locator('[data-login-gm]')).toHaveCount(0);

  // Register a normal account and confirm the GM tab stays hidden in game.
  await page.locator('[data-login-tab="register"]').click();
  await page.locator('input[name="username"]').fill('Plain1');
  await page.locator('input[name="password"]').fill('secret1');
  await page.locator('input[name="confirm"]').fill('secret1');
  await page.locator('.login-submit').click();
  await expect(page.locator('#login-title')).toHaveText('Choose your guild');
  await page.locator('[data-guild-enter="1"]').click();
  await expect(page.locator('#loading')).toBeHidden({ timeout: 20000 });
  await expect(page.locator('#gm-button')).toBeHidden();
  await page.keyboard.press('`');
  await expect(page.locator('#gm-console')).toBeHidden();

  // Log out (Settings → Log out), then sign in as the dev-seeded GM account.
  await page.locator('#settings-button').click();
  await page.locator('[data-modal-action="logout"]').click();
  await expect(page.locator('#login-screen')).toBeVisible({ timeout: 20000 });
  await page.locator('[data-login-tab="login"]').click();
  await page.locator('input[name="username"]').fill('gmtest');
  await page.locator('input[name="password"]').fill('gmtest123');
  await page.locator('.login-submit').click();
  await expect(page.locator('#login-title')).toHaveText('Choose your guild');
  await expect(page.locator('.login-gm-badge')).toBeVisible();
  await page.locator('[data-guild-enter="1"]').click();
  await expect(page.locator('#loading')).toBeHidden({ timeout: 20000 });

  // The GM button appears only for the GM account.
  await expect(page.locator('#gm-button')).toBeVisible();
  await page.keyboard.press('`');
  await expect(page.locator('#gm-console')).toBeVisible();
  await page.locator('[data-gm-console-input]').fill('help');
  await page.locator('[data-gm-console-form] button[type="submit"]').click();
  await expect(page.locator('[data-gm-console-log]')).toContainText('GM console');
  await page.locator('[data-gm-console-input]').fill('whoami');
  await page.locator('[data-gm-console-form] button[type="submit"]').click();
  await expect(page.locator('[data-gm-console-log]')).toContainText('gmtest');
  // A GM account can hide the tab, then bring it back from Settings.
  await page.locator('[data-gm-console-input]').fill('hide');
  await page.locator('[data-gm-console-form] button[type="submit"]').click();
  await expect(page.locator('#gm-button')).toBeHidden();
  await page.locator('#settings-button').click();
  await page.locator('[data-modal-action="gm"]').click();
  await expect(page.locator('#gm-button')).toBeVisible();
  await page.keyboard.press('`');
  await expect(page.locator('#gm-console')).toBeVisible();
  await page.screenshot({ path: 'artifacts/gm-console.png' });
});
