import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map((e) => e.message)).toEqual([])
})
test.beforeEach(async ({ page }) => {
  await page.goto('./')
})
test('timeline controls, selection, fixture override and export', async ({ page }) => {
  await page.getByLabel('Loop').click()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  await page.getByLabel('Timeline').press('Home')
  await page.getByLabel('Filter type').selectOption('Errors')
  await expect(page.locator('.req')).toHaveCount(1)
  await page.getByText('Success', { exact: true }).click()
  await expect(page.getByText('No matching requests.', { exact: false })).toBeVisible()
  await page.getByLabel('Response JSON').fill('{"custom":true}')
  await page.getByText('Export mock').click()
  const pending = page.waitForEvent('download')
  await page.getByText('Download flowtape.mjs').click()
  const d = await pending
  const src = await readFile(await d.path(), 'utf8')
  expect(src).toContain('custom')
  expect(src).not.toContain('INSERT_FIXTURES')
  expect(src).not.toContain('gateway_timeout')
})
test('imports a HAR without transmitting its fields and validates edits', async ({ page }) => {
  const calls: string[] = []
  page.on('request', (req) => calls.push(req.url()))
  const har = {
    log: {
      entries: [
        {
          time: 350,
          request: { method: 'GET', url: 'https://example.invalid/api/songs?id=SECRET' },
          response: {
            status: 200,
            content: { text: '{"title":"PRIVATE"}', mimeType: 'application/json' },
          },
        },
      ],
    },
  }
  await page.getByText('Import HAR').click()
  await page.locator('input[type=file]').setInputFiles({
    name: 'test.har',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(har)),
  })
  await page.getByText('Import session').click()
  await expect(page.getByLabel('Response JSON')).toHaveValue(/sample/)
  await expect(page.getByLabel('Response JSON')).not.toHaveValue(/PRIVATE/)
  await page.getByLabel('Response JSON').fill('{')
  await expect(page.getByText('Invalid JSON.', { exact: false })).toBeVisible()
  await page.getByText('Export mock').click()
  await expect(page.getByText('Download flowtape.mjs')).toBeDisabled()
  expect(calls).toEqual([])
})
test('phone layout has an accessible inspector and no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.locator('.req').first().click()
  await page.getByText('Rate limit', { exact: true }).click()
  await expect(page.getByLabel('Status code')).toHaveValue('429')
  await page.getByText('Back to requests').click()
  await expect(page.locator('aside')).toBeHidden()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375)
})

test('paging a large capture preserves state and filtering resets the page', async ({ page }) => {
  const entries = Array.from({ length: 88 }, (_, i) => ({
    time: 30,
    request: { method: 'GET', url: 'https://example.invalid/api/part-' + i },
    response: { status: i === 0 ? 404 : 200, content: { text: '{}', mimeType: 'application/json' } },
  }))
  await page.getByText('Import HAR').click()
  await page
    .locator('input[type=file]')
    .setInputFiles({
      name: 'batch.har',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ log: { entries } })),
    })
  await page.getByText('Import session').click()
  await expect(page.locator('.req')).toHaveCount(75)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.locator('.req')).toHaveCount(13)
  await page.getByLabel('Filter type').selectOption('Errors')
  await expect(page.locator('.req')).toHaveCount(1)
  await page.getByLabel('Filter type').selectOption('All')
  await expect(page.locator('.req').first()).toContainText('part-0')
})
