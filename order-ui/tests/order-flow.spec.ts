import { test, expect } from '@playwright/test';

test('customer can place an order and cancel it with a reason', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'Log in as Test User' }).click();
  await expect(page).toHaveURL('/shop');

  const airpodsCard = page.getByTestId('product-card-AirPods Pro');

  const [createOrderResponse] = await Promise.all([
    page.waitForResponse(
      res => res.request().method() === 'POST' && res.url().endsWith('/orders')
    ),
    airpodsCard.getByRole('button', { name: 'Buy Now' }).click(),
  ]);

  const createdOrder = await createOrderResponse.json();
  const orderId = createdOrder.id as string;

  await page.getByRole('link', { name: 'My Orders' }).click();
  await expect(page).toHaveURL('/orders');

  const orderCard = page.getByTestId(`order-card-${orderId}`);
  await expect(orderCard).toBeVisible();
  await expect(orderCard.getByTestId('order-status')).toHaveText('Created');

  await orderCard.getByRole('button', { name: 'Cancel Order' }).click();
  await orderCard.getByLabel('Why are you cancelling?').selectOption('Ordered by mistake');
  await orderCard.getByTestId('confirm-cancellation-button').click();

  await expect(orderCard.getByTestId('order-status')).toHaveText('Cancelled');
  await expect(orderCard).toContainText('Cancellation Reason');
  await expect(orderCard).toContainText('Ordered by mistake');
});
