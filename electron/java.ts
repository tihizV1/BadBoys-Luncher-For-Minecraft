import fs from 'fs'
import path from 'path'
import os from 'os'
import { execFileSync } from 'child_process'
import extract from 'extract-zip'
import { ROOT } from './config'
import { download } from './mods'

function find(dir: string, names: string[]): string | null {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) { const r = find(p, names); if (r) return r }
    else if (names.includes(e.name) && path.basename(dir) === 'bin') return p
  }
  return null
}

/** Java perso si défini, sinon JRE Temurin (Adoptium) téléchargé dans ~/.badboyslauncher/runtime. */
export async function ensureJava(major: number, custom: string, log: (m: string) => void): Promise<string> {
  if (custom && fs.existsSync(custom)) return custom
  const dir = path.join(ROOT, 'runtime', `java${major}`)
  const bins = process.platform === 'win32' ? ['javaw.exe'] : ['java']
  if (fs.existsSync(dir)) { const f = find(dir, bins); if (f) return f }
  const osName = { win32: 'windows', darwin: 'mac', linux: 'linux' }[process.platform as string] ?? 'linux'
  const arch = os.arch() === 'arm64' ? 'aarch64' : 'x64'
  const url = `https://api.adoptium.net/v3/binary/latest/${major}/ga/${osName}/${arch}/jre/hotspot/normal/eclipse`
  const archive = path.join(ROOT, 'runtime', `java${major}.${osName === 'windows' ? 'zip' : 'tar.gz'}`)
  log(`Téléchargement de Java ${major}…`)
  await download(url, archive)
  fs.mkdirSync(dir, { recursive: true })
  if (osName === 'windows') await extract(archive, { dir })
  else execFileSync('tar', ['-xzf', archive, '-C', dir])
  fs.unlinkSync(archive)
  const f = find(dir, bins); if (!f) throw new Error('Java introuvable après extraction')
  return f
}
