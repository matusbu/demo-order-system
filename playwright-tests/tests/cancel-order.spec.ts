import { test, expect } from '@playwright/test';

test('buy AirPods Pro and cancel the order with a reason', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Log in as Test User' }).click();
  await expect(page).toHaveURL(/\/shop$/);

  const productCard = page.getByRole('heading', { name: 'AirPods Pro', exact: true }).locator('..');
  await productCard.getByRole('button', { name: 'Buy Now' }).click();

  await expect(page).toHaveURL(/\/orders$/, { timeout: 10000 });

  // Newest order is rendered first (orders are sorted by creation date, descending).
  const orderCard = page
    .getByRole('heading', { name: 'My Orders' })
    .locator('xpath=following-sibling::div[1]/div[1]');
  await expect(orderCard).toContainText('AirPods Pro');

  await orderCard.getByRole('button', { name: 'Cancel Order' }).click();
  await orderCard.getByLabel('Why are you cancelling?').selectOption({ label: 'Ordered by mistake' });
  await orderCard.getByRole('button', { name: 'Confirm Cancellation' }).click();

  await expect(orderCard.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(orderCard.getByText('Ordered by mistake')).toBeVisible();
});
