import fs from 'fs'
import path from 'path'
import { app } from 'electron'
import { ROOT } from './config'

export interface Mod { id: string; name: string; file: string; url?: string; modrinth?: string; default?: boolean }
export interface Profile { id: string; name: string; mc: string; loader: 'fabric' | 'forge' | 'vanilla'; java: number;
  forge?: { file: string; url: string; versionId: string }; mods: Mod[] }
export interface News { date: string; title: string; text: string }
export interface Manifest { version: number; profiles: Profile[]; news?: News[] }

/** Télécharge ton manifeste distant, sinon retombe sur le manifeste embarqué. */
export async function getManifest(url: string): Promise<Manifest> {
  if (url) {
    try { const r = await fetch(url); if (r.ok) return await r.json() as Manifest } catch { /* fallback */ }
  }
  return JSON.parse(fs.readFileSync(path.join(app.getAppPath(), 'manifest.default.json'), 'utf8'))
}

export async function download(url: string, dest: string) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`HTTP ${r.status} – ${url}`)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()))
}

/** Cherche sur Modrinth la bonne version du mod (selon version MC + loader) et renvoie son lien direct. */
async function resolveModrinth(slug: string, mc: string, loader: string): Promise<string> {
  const q = `game_versions=${encodeURIComponent(JSON.stringify([mc]))}&loaders=${encodeURIComponent(JSON.stringify([loader]))}`
  const r = await fetch(`https://api.modrinth.com/v2/project/${slug}/version?${q}`, { headers: { 'User-Agent': 'BadboysLauncher/0.1' } })
  if (!r.ok) throw new Error(`Modrinth "${slug}" introuvable`)
  const versions: any[] = await r.json()
  if (!versions.length) throw new Error(`"${slug}" n'existe pas pour ${mc} ${loader}`)
  const files: any[] = versions[0].files
  return (files.find(f => f.primary) ?? files[0]).url
}

/**
 * Prépare <instance>/mods : télécharge les jars manquants (bibliothèque),
 * retire les jars gérés par le launcher puis copie uniquement ceux activés.
 */
export async function syncMods(p: Profile, enabled: Record<string, boolean>, instDir: string, log: (m: string) => void) {
  const lib = path.join(ROOT, 'mods-library', p.id)
  const dest = path.join(instDir, 'mods')
  fs.mkdirSync(lib, { recursive: true }); fs.mkdirSync(dest, { recursive: true })
  for (const m of p.mods) { // nettoyage des jars gérés
    const f = path.join(dest, m.file); if (fs.existsSync(f)) fs.unlinkSync(f)
  }
  for (const m of p.mods) {
    const on = enabled[m.id] ?? !!m.default
    if (!on) continue
    const src = path.join(lib, m.file)
    if (!fs.existsSync(src)) {
      log(`Téléchargement du mod ${m.name}…`)
      try {
        const url = m.modrinth ? await resolveModrinth(m.modrinth, p.mc, p.loader) : m.url
        if (!url) throw new Error(`pas de source : mets le fichier dans ${lib}`)
        await download(url, src)
      } catch (e: any) { log(`⚠ ${m.name} ignoré (${e.message})`); continue }
    }
    fs.copyFileSync(src, path.join(dest, m.file))
  }
}
