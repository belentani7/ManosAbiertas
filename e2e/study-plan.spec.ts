import { test, expect } from '@playwright/test';

test('a level keeps the same progress across translations and after reload', async ({page}) => {
  await page.goto('/index.html');
  await page.getByRole('link',{name:'Mi plan', exact:true}).click();
  await expect(page.locator('#count')).toHaveText('208 niveles');
  await page.locator('#target').selectOption('1');
  await page.locator('#search').fill('recomiendan');
  await page.locator('.card a').first().click();
  await expect(page.locator('#body table').first()).toBeVisible();
  await page.locator('#finish').click();
  await page.locator('#close').click();
  await expect(page.locator('#week')).toContainText('Meta conseguida');
  await page.reload();
  await page.locator('#clear').click();
  await page.locator('#status').selectOption('done');
  for (const language of ['PT','EN','CA','ES']) {
    await page.locator('#language').selectOption(language);
    await expect(page.locator('.card')).toHaveCount(1);
    await expect(page.locator('.card a')).toHaveAttribute('href', new RegExp('02-' + language + '.html$'));
    await expect(page.locator('#score')).toHaveText('1 de 208 niveles');
  }
  await page.locator('.card button').last().click();
  await expect(page.locator('#score')).toHaveText('0 de 208 niveles');
});
