import { app, BrowserWindow } from 'electron'
import fs from 'fs'
import { execFile } from 'child_process'
import { promisify } from 'util'
import extract from 'extract-zip'
import path from 'path'
import { Client, Authenticator } from 'minecraft-launcher-core'
import { Config, ROOT, saveConfig } from './config'
import { Manifest, download, syncMods } from './mods'
import { ensureJava } from './java'

const run = promisify(execFile)

/** Télécharge le jar + json vanilla (requis par l'installateur Forge). */
async function ensureVanilla(mc: string, shared: string) {
  const dir = path.join(shared, 'versions', mc)
  const jar = path.join(dir, `${mc}.jar`)
  if (fs.existsSync(jar) && fs.existsSync(path.join(dir, `${mc}.json`))) return
  const man: any = await (await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json')).json()
  const v = man.versions.find((x: any) => x.id === mc)
  const j: any = await (await fetch(v.url)).json()
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, `${mc}.json`), JSON.stringify(j))
  await download(j.downloads.client.url, jar)
}

/** Installe Forge (ancien format) sans lancer l'installateur : lit install_profile.json, copie le jar universel et télécharge les libs. */
async function installForge(installer: string, verId: string, shared: string, log: (m: string) => void) {
  const tmp = path.join(ROOT, 'tmp-forge')
  fs.rmSync(tmp, { recursive: true, force: true })
  await extract(installer, { dir: tmp })
  const prof = JSON.parse(fs.readFileSync(path.join(tmp, 'install_profile.json'), 'utf8'))
  const vi = prof.versionInfo
  vi.id = verId
  const rel = (name: string) => { const [g, a, v] = name.split(':'); return `${g.replace(/\./g, '/')}/${a}/${v}/${a}-${v}.jar` }
  const libs = path.join(shared, 'libraries')
  // jar universel de Forge (embarqué dans l'installateur)
  const uni = path.join(libs, rel(prof.install.path))
  fs.mkdirSync(path.dirname(uni), { recursive: true })
  fs.copyFileSync(path.join(tmp, prof.install.filePath), uni)
  // librairies requises par Forge (launchwrapper, asm, scala…)
  for (const lib of vi.libraries) {
    if (lib.name === prof.install.path) continue
    const dest = path.join(libs, rel(lib.name))
    if (fs.existsSync(dest)) continue
    const base = (lib.url ?? 'https://libraries.minecraft.net/')
      .replace('http://files.minecraftforge.net/maven/', 'https://maven.minecraftforge.net/').replace(/^http:/, 'https:')
    log(`Librairie ${lib.name.split(':')[1]}…`)
    try { await download(base + rel(lib.name), dest) }
    catch { try { await download('https://libraries.minecraft.net/' + rel(lib.name), dest) } catch { log(`⚠ ${lib.name} introuvable`) } }
  }
  const dir = path.join(shared, 'versions', verId)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, `${verId}.json`), JSON.stringify(vi))
  fs.rmSync(tmp, { recursive: true, force: true })
}

/** Place la cape choisie là où CustomSkinLoader la lit (LocalSkin/capes/<pseudo>.png). */
function syncCape(cfg: Config, instDir: string) {
  if (!cfg.account) return
  const dir = path.join(instDir, 'CustomSkinLoader', 'LocalSkin', 'capes')
  fs.mkdirSync(dir, { recursive: true })
  const dest = path.join(dir, `${cfg.account.name}.png`)
  if (fs.existsSync(dest)) fs.unlinkSync(dest)
  const src = cfg.cape ? path.join(ROOT, 'capes', cfg.cape) : ''
  if (src && fs.existsSync(src)) fs.copyFileSync(src, dest)
}

/** Réglages "fluides" (style OptiFine) appliqués UNE fois par profil, sans écraser les autres options du joueur. */
function applyPreset(instDir: string, mc: string) {
  const marker = path.join(instDir, '.bb-preset')
  if (fs.existsSync(marker)) return
  const modern = +mc.split('.')[1] >= 20
  const preset: Record<string, string> = modern
    ? { renderDistance: '8', simulationDistance: '6', graphicsMode: '0', particles: '2', maxFps: '260', enableVsync: 'false',
        entityDistanceScaling: '0.75', biomeBlendRadius: '1', mipmapLevels: '2', bobView: 'false', entityShadows: 'false', renderClouds: '"false"' }
    : { renderDistance: '8', fancyGraphics: 'false', particles: '2', maxFps: '260', enableVsync: 'false',
        viewBobbing: 'false', ao: '0', entityShadows: 'false', mipmapLevels: '2', clouds: 'false' }
  const file = path.join(instDir, 'options.txt')
  const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean) : []
  for (const [k, v] of Object.entries(preset)) {
    const i = lines.findIndex(l => l.startsWith(k + ':'))
    if (i >= 0) lines[i] = `${k}:${v}`; else lines.push(`${k}:${v}`)
  }
  fs.writeFileSync(file, lines.join('\n') + '\n')
  fs.writeFileSync(marker, '1')
}

/** Écran de chargement Forge (1.8.9) aux couleurs Badboys, via config/splash.properties. Appliqué une fois. */
function applySplash(instDir: string, mc: string) {
  if (+mc.split('.')[1] >= 20) return          // 1.20+ : géré par le mod
  const marker = path.join(instDir, '.bb-splash')
  if (fs.existsSync(marker)) return
  const dir = path.join(instDir, 'config')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, 'splash.properties')
  const vals: Record<string, string> = { background: '0x0B0818', fontColor: '0xB57BFF', barBackgroundColor: '0x1A1438',
    barBorderColor: '0x8B3DFF', barColor: '0x8B3DFF' }
  const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean) : []
  for (const [k, v] of Object.entries(vals)) {
    const i = lines.findIndex(l => l.startsWith(k + '='))
    if (i >= 0) lines[i] = `${k}=${v}`; else lines.push(`${k}=${v}`)
  }
  fs.writeFileSync(file, lines.join('\n') + '\n')
  fs.writeFileSync(marker, '1')
}

/** 1.8.9 : remplace le logo Mojang du chargement par la couronne Badboys (patch du jar client). */
function patchMojangLogo(shared: string, mc: string) {
  if (+mc.split('.')[1] >= 20) return
  const jar = path.join(shared, 'versions', mc, `${mc}.jar`)
  const png = path.join(app.getAppPath(), 'assets', 'mojang.png')
  if (!fs.existsSync(jar) || !fs.existsSync(png)) return
  try {
    const AdmZip = require('adm-zip')
    const entry = 'assets/minecraft/textures/gui/title/mojang.png'
    const data = fs.readFileSync(png)
    const zip = new AdmZip(jar)
    const e = zip.getEntry(entry)
    if (e && e.header.size === data.length) return      // déjà patché
    zip.updateFile(entry, data)
    zip.writeZip(jar)
  } catch { /* non bloquant */ }
}

// Flags d'Aikar (G1GC) – anti-freeze
const AIKAR = ['-XX:+UseG1GC','-XX:+ParallelRefProcEnabled','-XX:MaxGCPauseMillis=200','-XX:+UnlockExperimentalVMOptions',
  '-XX:+DisableExplicitGC','-XX:+AlwaysPreTouch','-XX:G1NewSizePercent=30','-XX:G1MaxNewSizePercent=40',
  '-XX:G1HeapRegionSize=8M','-XX:G1ReservePercent=20','-XX:G1HeapWastePercent=5','-XX:G1MixedGCCountTarget=4',
  '-XX:InitiatingHeapOccupancyPercent=15','-XX:G1MixedGCLiveThresholdPercent=90','-XX:G1RSetUpdatingPauseTimePercent=5',
  '-XX:SurvivorRatio=32','-XX:+PerfDisableSharedMem','-XX:MaxTenuringThreshold=1']

/** Compte hors-ligne ("crack") : UUID généré depuis le pseudo, aucune connexion Microsoft. */
export function offlineAccount(name: string) {
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new Error('Pseudo invalide (3-16 caractères : lettres, chiffres, _)')
  const auth: any = Authenticator.getAuth(name)
  return { type: 'offline' as const, name, uuid: auth.uuid }
}

export async function play(win: BrowserWindow, cfg: Config, manifest: Manifest) {
  const send = (ch: string, d: any) => !win.isDestroyed() && win.webContents.send(ch, d)
  const log = (m: string) => send('launch:progress', { task: m, pct: null })
  const profile = manifest.profiles.find(p => p.id === cfg.profile)
  if (!profile) throw new Error('Profil introuvable')
  if (!cfg.account) throw new Error('Aucun compte sélectionné')

  const instDir = path.join(ROOT, 'instances', profile.id)
  const shared = path.join(ROOT, 'shared')
  fs.mkdirSync(instDir, { recursive: true })

  // 1. Auth : offline (crack) ou Microsoft (token MCLC déjà stocké par msmc)
  const authorization: any = cfg.account.type === 'offline'
    ? Authenticator.getAuth(cfg.account.name)
    : cfg.account.mclc

  // 2. Java
  const javaPath = await ensureJava(profile.java, cfg.javaPath, log)

  // 3. Mods ON/OFF
  log('Vérification des mods…')
  await syncMods(profile, cfg.mods[profile.id] ?? {}, instDir, log)

  syncCape(cfg, instDir)
  applyPreset(instDir, profile.mc)
  applySplash(instDir, profile.mc)
  patchMojangLogo(shared, profile.mc)

  // 4. Loader
  const version: any = { number: profile.mc, type: 'release' }
  const opts: any = {
    authorization, root: shared, javaPath, version,
    overrides: { gameDirectory: instDir },
    memory: { max: `${cfg.ramGb}G`, min: `${cfg.ramGb}G` },
    customArgs: cfg.jvmFlags ? AIKAR : [],
    window: cfg.fullscreen ? { fullscreen: true } : { width: cfg.width, height: cfg.height },
  }
  if (cfg.autoJoin && cfg.server.trim()) {   // connexion directe au serveur favori
    const [host, port = '25565'] = cfg.server.trim().split(':')
    if (+profile.mc.split('.')[1] >= 20) opts.quickPlay = { type: 'multiplayer', identifier: `${host}:${port}` }
    else opts.server = { host, port }
  }
  if (profile.loader === 'fabric') {
    log('Préparation de Fabric…')
    const base = `https://meta.fabricmc.net/v2/versions/loader/${profile.mc}`
    const loaders: any[] = await (await fetch(base)).json()
    const profJson: any = await (await fetch(`${base}/${loaders[0].loader.version}/profile/json`)).json()
    const dir = path.join(shared, 'versions', profJson.id)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, `${profJson.id}.json`), JSON.stringify(profJson))
    version.custom = profJson.id
  } else if (profile.loader === 'forge' && profile.forge) {
    const f = path.join(ROOT, 'forge', profile.forge.file)
    if (!fs.existsSync(f)) { log('Téléchargement de Forge…'); await download(profile.forge.url, f) }
    const verId = profile.forge.versionId
    if (!fs.existsSync(path.join(shared, 'versions', verId, `${verId}.json`))) {
      log('Installation de Forge (1 à 2 minutes)…')
      await installForge(f, verId, shared, log)
    }
    version.custom = verId
  }

  // 5. Lancement
  const mc = new Client()
  mc.on('progress', (e: any) => send('launch:progress', { task: `Chargement ${e.type}`, pct: e.total ? Math.round(e.task / e.total * 100) : null }))
  mc.on('package-extract', () => log('Extraction des natives…'))
  mc.on('debug', (m: string) => console.log('[MCLC]', m))
  mc.on('data', (m: string) => { console.log(m); send('launch:log', m) })
  mc.on('close', (code: number) => send('launch:closed', code))
  const proc = await mc.launch(opts)
  if (!proc) throw new Error('Échec du lancement (voir la console)')
  saveConfig({ lastPlayed: Date.now() })
  send('launch:progress', { task: 'Minecraft démarre…', pct: 100 })
}
