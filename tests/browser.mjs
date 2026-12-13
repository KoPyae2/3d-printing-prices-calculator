// Runs on an isolated profile and ephemeral loopback port. Build the PWA first.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'

const base = '/3d-printing-prices-calculator/'
const server = await preview({ configFile: false, base, preview: { host: '127.0.0.1', port: 0 } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port + base
const engines = process.argv.includes('--webkit') ? [chromium, webkit] : [chromium]
try {
  for (const engine of engines) {
    const browser = await engine.launch()
    try {
      const context = await browser.newContext({
        viewport: { width: 375, height: 812 },
        hasTouch: true,
        isMobile: true,
        timezoneId: 'Asia/Yangon',
      })
      const page = await context.newPage()
      page.setDefaultTimeout(10000)
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      const button = (name, container = page) => container.getByRole('button', { name, exact: true })
      const tab = (name) => button(name, page.getByRole('navigation')).click()
      const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true })
      const confirm = (name) => button(name, page.getByRole('alertdialog')).click()
      const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('polycrafy.calculator.v1')))
      const fit = async (name) => {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        assert.ok(overflow <= 1, name + ' overflows ' + overflow)
        if (process.env.SHOT_DIR && engine === chromium) {
          await page.evaluate(() => scrollTo(0, 0))
          await page.screenshot({
            fullPage: true,
            path: process.env.SHOT_DIR + '/' + name + '.png',
            animations: 'disabled',
          })
        }
      }

      await page.goto(url)
      await field('Weight').waitFor()
      await page.waitForFunction(() => navigator.serviceWorker?.controller)
      const total = () => page.locator('.amount').innerText()
      await fit('minimal-blank')
      await field('Weight').fill('၁၀၀')
      assert.match(await total(), /—/)
      await field('Hours').fill('5')
      await field('All-in cost for 1 kg').fill('40k')
      await field('All-in cost for 1 kg').blur()
      assert.equal(await field('All-in cost for 1 kg').inputValue(), '40,000')
      assert.match(await total(), /26,000/)
      assert.match(await page.locator('.metrics').innerText(), /11,800/)
      await fit('minimal-mobile')
      await page.setViewportSize({ width: 1280, height: 840 })
      await fit('minimal-desktop')
      await page.setViewportSize({ width: 320, height: 720 })
      await fit('minimal-small')
      await field('Weight').fill('400,000')
      await fit('minimal-large-price')
      await field('Weight').fill('100')
      const table = page.locator('.comparison')
      assert.match(await table.innerText(), /4,000/)
      assert.match(await table.innerText(), /15,000/)
      assert.match(await table.locator('tfoot').innerText(), /26,000\s+14,200/)
      await button('Whole plate').click()
      await field('Quantity').fill('5')
      assert.match(await total(), /26,000/)
      await button('Per piece').click()
      assert.match(await total(), /129,000/)
      await button('Whole plate').click()
      await page.locator('.extras summary').click()
      await field('Delivery charge').fill('3000')
      assert.match(await total(), /29,000/)
      assert.match(await page.locator('.metrics').innerText(), /11,800/)
      await field('Your delivery cost').fill('2000')
      assert.match(await page.locator('.metrics').innerText(), /12,800/)
      const openService = async (name) => page.locator('.service summary').filter({ hasText: name }).click()
      await openService('CAD design fee')
      await field('Design preset').selectOption('cad-simple')
      await field('My design cost').fill('5000')
      await openService('CAD design fee')
      await openService('Add-ons')
      await field('Add a service or item').selectOption('add-box')
      await field('Qty').fill('2')
      await field('My cost each').fill('500')
      assert.match(await total(), /47,000/)
      assert.match(await table.locator('tfoot').innerText(), /47,000\s+22,200/)
      await fit('services-small')
      await page.setViewportSize({ width: 1280, height: 900 })
      await page.locator('.extras summary').click()
      await openService('Add-ons')
      await fit('client-price')
      await button('Invoice / Voucher').click()
      await field('Customer').fill('မသီတာ')
      await field('Item name').fill('Desk organizer')
      await field('Document number').fill('PC-001')
      await field('Amount paid').fill('50000')
      assert.equal(await button('Save PNG').count(), 0)
      await field('Amount paid').fill('10000')
      await button('Voucher').click()
      await page.getByRole('img', { name: /VOUCHER.*37,000/ }).waitFor()
      await fit('invoice')
      const [png] = await Promise.all([page.waitForEvent('download'), button('Save PNG').click()])
      const bytes = await readFile(await png.path())
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
      assert.equal(
        bytes.toString('base64'),
        (await page.locator('.receipt-preview img').getAttribute('src')).split(',')[1],
      )
      if (process.env.SHOT_DIR && engine === chromium)
        await png.saveAs(process.env.SHOT_DIR + '/receipt-sample.png')
      await page.setViewportSize({ width: 320, height: 720 })
      await fit('invoice-small')
      await tab('Calculator')
      assert.doesNotMatch(JSON.stringify(await state()), /မသီတာ|PC-001|Desk organizer/)
      await openService('CAD design fee')
      await field('Design only').check()
      assert.match(await total(), /21,000/)
      await field('Design only').uncheck()
      await button('Clear CAD').click()
      await openService('Add-ons')
      await button('Remove Cardboard box').click()
      assert.match(await total(), /29,000/)
      await button('Custom add-on').click()
      await field('Add-on name').fill('Paint')
      await field('Client price each').fill('၂k')
      await field('My cost each').fill('1000')
      await field('Qty').fill('3')
      assert.match(await table.locator('tfoot').innerText(), /35,000\s+19,200/)
      await button('Remove Paint').click()
      await button('Edit filaments').click()
      await button('Edit PLA').click()
      assert.doesNotMatch(await page.locator('body').innerText(), /stock|spool colou?r|voucher|orders/i)
      await fit('minimal-filaments')
      await field('All-in cost for 1 kg').fill('၄၀,၀၀၀')
      await button('Save filament').click()
      await tab('Calculator')
      await context.setOffline(true)
      await page.reload()
      await field('Plate weight').waitFor()
      assert.match(await total(), /29,000/)
      await button('Invoice / Voucher').click()
      await button('Save PNG').waitFor()
      assert.equal(await field('Customer').inputValue(), '')
      await tab('Calculator')
      await button('Reset').click()
      await confirm('Reset')
      assert.match(await total(), /—/)
      assert.equal(await field('All-in cost for 1 kg').inputValue(), '40,000')
      await tab('Settings')
      await page.getByRole('button', { name: /CAD & add-ons/ }).click()
      await button('Edit Cardboard box').click()
      await field('Client price each').fill('1750')
      await field('My cost each').fill('650')
      await button('Save preset').click()
      await fit('presets')
      await tab('Calculator')
      await openService('Add-ons')
      await field('Add a service or item').selectOption('add-box')
      assert.equal(await field('Client price each').inputValue(), '1,750')
      assert.equal(await field('My cost each').inputValue(), '650')
      await button('Remove Cardboard box').click()
      await tab('Settings')
      await button('Dark').click()
      await tab('Calculator')
      await field('Weight').fill('100')
      await field('Hours').fill('5')
      await page.setViewportSize({ width: 390, height: 844 })
      await fit('minimal-dark')
      await button('Edit rates').click()
      await field('Your running cost per hour').fill('500')
      await tab('Calculator')
      assert.match(await page.locator('.metrics').innerText(), /6,700/)
      assert.match(await total(), /26,000/)
      await tab('Settings')
      await page.locator('summary').click()
      const [backup] = await Promise.all([page.waitForEvent('download'), button('Back up').click()])
      const file = await backup.path()
      const backupData = JSON.parse(await readFile(file, 'utf8'))
      assert.equal(backupData.state.filaments[0].costPerKg, 40000)
      await context.setOffline(false)
      await page.evaluate(() => localStorage.setItem('polycrafy.calculator.v1', '{broken'))
      await page.reload()
      await button('Download original data').waitFor()
      const [picker] = await Promise.all([page.waitForEvent('filechooser'), button('Restore file').click()])
      await picker.setFiles(file)
      await confirm('Restore')
      await tab('Calculator')
      assert.equal((await state()).filaments[0].costPerKg, 40000)
      const old = JSON.stringify({
        ...backupData.state,
        version: 6,
        orders: [{ customer: 'Legacy data' }],
        filaments: [
          { id: 'legacy', name: 'PETG', brand: 'Test', pricePerGram: 175, costPerKg: 47500, stockG: 400 },
        ],
      })
      await page.evaluate((raw) => {
        localStorage.removeItem('polycrafy.calculator.v1')
        localStorage.setItem('polycrafy.state.v2', raw)
      }, old)
      await page.goto(url + '#/orders')
      await page.reload()
      await field('Weight').waitFor()
      assert.equal(await field('All-in cost for 1 kg').inputValue(), '47,500')
      await field('Hours').fill('2')
      await tab('Settings')
      assert.equal(await page.evaluate(() => localStorage.getItem('polycrafy.state.v2')), old)
      assert.doesNotMatch(JSON.stringify(await state()), /orders|customer|stockG/)
      await page.evaluate(() => {
        Storage.prototype.setItem = () => {
          throw new DOMException('Full', 'QuotaExceededError')
        }
      })
      await tab('Calculator')
      await field('Hours').fill('3')
      await page.getByRole('alert').waitFor()
      assert.equal((await state()).draft.printHoursPerUnit, 2)
      assert.deepEqual(errors, [])
      console.log(
        engine.name() +
          ': layout, client and shop prices, presets, PNG export, offline use, restore, migration and quota checks passed',
      )
    } finally {
      await browser.close()
    }
  }
} finally {
  await server.close()
}
