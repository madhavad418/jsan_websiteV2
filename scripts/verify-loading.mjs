import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import puppeteer from 'puppeteer'

const root = path.resolve('dist')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml' }
const server = createServer(async (req, res) => {
  const requested = path.resolve(root, '.' + new URL(req.url, 'http://localhost').pathname)
  if (!requested.startsWith(root + path.sep) && requested !== root) { res.writeHead(403).end(); return }
  const file = path.extname(requested) ? requested : path.join(root, 'index.html')
  try { res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream'); res.end(await readFile(file)) }
  catch { res.writeHead(404).end() }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await puppeteer.launch({ headless: true })
  const page = await browser.newPage()
  const base = `http://127.0.0.1:${server.address().port}`
  await page.setViewport({ width: 390, height: 844 })
  await page.setRequestInterception(true)
  let releaseRoute
  let holdImages = true
  const images = []
  page.on('request', request => {
    if (!request.url().startsWith(base)) return void request.abort()
    if (/\/Home-.*\.js/.test(request.url())) { releaseRoute = () => request.continue(); return }
    if (holdImages && request.resourceType() === 'image') { images.push(request); return }
    void request.continue()
  })
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.page-skeleton')
  await page.waitForFunction(() => document.querySelector('.skip-link'))
  assert.equal(await page.$eval('.page-skeleton', el => el.getAttribute('role')), 'status')
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile skeleton overflows')
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  assert.equal(await page.$eval('.skeleton-block', el => getComputedStyle(el).animationName), 'none')
  await releaseRoute()
  await page.waitForSelector('img.jsan-hero-photo[data-image-loading="true"]')
  assert.equal(await page.$('.page-skeleton'), null, 'Content should be usable while images download')
  holdImages = false
  await Promise.all(images.map(request => request.continue()))
  await page.waitForSelector('img.jsan-hero-photo:not([data-image-loading])')
  assert(await page.$eval('img.jsan-hero-photo', img => img.naturalWidth > 0))
  await page.setViewport({ width: 1440, height: 900 })
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Desktop overflows')
  console.log('PASS: route skeleton, mobile layout, reduced motion, pending image placeholder, successful image load, desktop layout')
} finally {
  await browser?.close()
  server.close()
}
