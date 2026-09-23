// cPanel deploy: builds the site and uploads dist/ to the FTP web root (public_html).
// Existing remote files (.htaccess, assets.zip, subdomain folders, cgi-bin, ...) are PRESERVED 
// this only overwrites/adds the freshly built files; it never deletes remote-only files.
//
// Usage:
//   cpanel --prod              build, then upload dist/ to production
//   cpanel --prod --no-build   skip the build, just upload the existing dist/
//   cpanel --prod --fast       skip re-uploading unchanged media (see below)
//   cpanel --prod --verbose    print the raw FTP protocol log
//
// --fast sends every file the site is built from (HTML, JS, CSS, PHP, .htaccess, JSON,
// XML, text) unconditionally, and skips only large static media - images, video, fonts,
// documents - that is already on the server at exactly the same size. dist/ carries
// hundreds of MB of photography and generated derivatives that never change between
// deploys, so a full upload spends most of its time resending identical bytes.
//
// Credentials can be overridden with env vars (FTP_HOST, FTP_PORT, FTP_USER,
// FTP_PASSWORD, FTP_SECURE, FTP_REMOTE_DIR); otherwise the defaults below are used.

import { Client } from 'basic-ftp'
import { spawnSync } from 'node:child_process'
import { existsSync, promises as fsp } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(__dirname, '..')
const distDir = path.join(projectRoot, 'dist')

const cfg = {
  host: process.env.FTP_HOST || '92.205.175.216',
  port: Number(process.env.FTP_PORT || 21),
  user: process.env.FTP_USER || 'pavanjsan@jsanconsulting.com',
  password: process.env.FTP_PASSWORD || 'Jsanconsulting773!',
  secure: process.env.FTP_SECURE === 'true', // plain FTP by default (matches this server)
  remoteDir: process.env.FTP_REMOTE_DIR || '/', // FTP root == public_html
}

const args = process.argv.slice(2)
const isProd = args.includes('--prod') || args.includes('--production')
const skipBuild = args.includes('--no-build')
const verbose = args.includes('--verbose')
const fast = args.includes('--fast')

const log = (...a) => console.log('[cpanel]', ...a)

if (!isProd) {
  console.error('[cpanel] Refusing to deploy without --prod.')
  console.error('         Usage: cpanel --prod [--no-build] [--verbose]')
  process.exit(1)
}

// 1) Build ----------------------------------------------------------------
if (!skipBuild) {
  log('Building (npm run build) ...')
  const r = spawnSync('npm', ['run', 'build'], { cwd: projectRoot, stdio: 'inherit', shell: true })
  if (r.status !== 0) {
    console.error('[cpanel] Build failed  aborting deploy.')
    process.exit(r.status || 1)
  }
} else {
  log('Skipping build (--no-build).')
}

if (!existsSync(distDir)) {
  console.error('[cpanel] dist/ not found  nothing to upload. Run a build first.')
  process.exit(1)
}

// 2) Upload ---------------------------------------------------------------
/** Media that is safe to skip when the server already has a byte-identical copy. */
const SKIPPABLE = /\.(png|jpe?g|webp|avif|gif|svg|ico|mp4|webm|mov|woff2?|ttf|otf|eot|pdf|pptx?|docx?|xlsx?|zip)$/i

/**
 * Upload everything that matters, skip media the server already has at the same size.
 *
 * Code and configuration are always sent: a same-size JS or PHP file can still be a
 * different build. Media is content-addressed or stable, so an identical size means an
 * identical file in practice.
 */
async function uploadChanged(client, rootDir) {
  const remote = new Map()
  const walkRemote = async (dir, rel = '', depth = 0) => {
    let list
    try { list = await client.list(dir) } catch { return }
    for (const entry of list) {
      const key = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory) {
        if (depth < 8) await walkRemote(`${dir.replace(/\/$/, '')}/${entry.name}`, key, depth + 1)
      } else {
        remote.set(key, entry.size)
      }
    }
  }
  log('Indexing remote files ...')
  await walkRemote(cfg.remoteDir || '/')
  log(`Remote has ${remote.size} file(s).`)

  const ensured = new Set()
  let uploaded = 0
  let skipped = 0
  let bytes = 0

  const walkLocal = async (dir, rel = '') => {
    for (const entry of (await fsp.readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const localPath = path.join(dir, entry.name)
      const key = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        await walkLocal(localPath, key)
        continue
      }
      const size = (await fsp.stat(localPath)).size
      if (SKIPPABLE.test(entry.name) && remote.get(key) === size) {
        skipped++
        continue
      }
      const remoteDir = rel ? `${(cfg.remoteDir || '/').replace(/\/$/, '')}/${rel}` : cfg.remoteDir || '/'
      if (!ensured.has(remoteDir)) {
        await client.ensureDir(remoteDir)
        ensured.add(remoteDir)
      } else {
        await client.cd(remoteDir)
      }
      await client.uploadFrom(localPath, entry.name)
      uploaded++
      bytes += size
      if (uploaded % 25 === 0) log(`   ${uploaded} uploaded, ${skipped} skipped ...`)
    }
  }

  await walkLocal(rootDir)
  return { uploaded, skipped, mb: (bytes / 1048576).toFixed(1) }
}

const client = new Client(30000)
client.ftp.verbose = verbose

const seen = new Set()
client.trackProgress((info) => {
  if (info.name && !seen.has(info.name)) {
    seen.add(info.name)
    log('↑', info.name)
  }
})

try {
  log(`Connecting to ${cfg.host}:${cfg.port} as ${cfg.user} (secure=${cfg.secure}) ...`)
  await client.access({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    secure: cfg.secure,
  })

  if (cfg.remoteDir && cfg.remoteDir !== '/') {
    await client.ensureDir(cfg.remoteDir)
  } else {
    await client.cd('/')
  }

  log(`Uploading dist/ -> ${cfg.remoteDir}  (existing files like .htaccess are preserved)`)

  if (!fast) {
    await client.uploadFromDir(distDir)
    client.trackProgress()
    log(`✅ Deploy complete  uploaded ${seen.size} file(s). Existing remote files were left untouched.`)
  } else {
    const stats = await uploadChanged(client, distDir)
    client.trackProgress()
    log(
      `✅ Deploy complete  uploaded ${stats.uploaded} file(s) (${stats.mb} MB), ` +
        `skipped ${stats.skipped} unchanged media file(s). Existing remote files were left untouched.`
    )
  }
} catch (err) {
  console.error('[cpanel] ❌ Deploy failed:', err && err.message ? err.message : err)
  process.exitCode = 1
} finally {
  client.close()
}
