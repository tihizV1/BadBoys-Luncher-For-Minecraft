import { app } from 'electron'
import fs from 'fs'
import path from 'path'

export const ROOT = path.join(app.getPath('home'), '.badboyslauncher')
const FILE = path.join(ROOT, 'config.json')

export interface Account { type: 'offline' | 'microsoft'; name: string; uuid?: string; mclc?: any }
export interface Config {
  account: Account | null
  profile: string
  ramGb: number
  javaPath: string
  jvmFlags: boolean
  fullscreen: boolean
  width: number
  height: number
  manifestUrl: string            // ton manifeste hébergé (vide = manifeste embarqué)
  mods: Record<string, Record<string, boolean>>  // profil -> modId -> actif
  lastPlayed: number | null
  server: string                 // serveur favori (host ou host:port)
  cape: string                   // fichier PNG choisi dans ~/.badboyslauncher/capes ('' = aucune)
  autoJoin: boolean              // rejoindre automatiquement au lancement
}
const DEFAULTS: Config = { account: null, profile: 'pvp-1.20.4', ramGb: 4, javaPath: '', jvmFlags: true,
  fullscreen: false, width: 1280, height: 720, manifestUrl: '', mods: {}, lastPlayed: null, server: '', autoJoin: false, cape: '' }

export function loadConfig(): Config {
  fs.mkdirSync(ROOT, { recursive: true })
  try { return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) } } catch { return { ...DEFAULTS } }
}
export function saveConfig(patch: Partial<Config>): Config {
  const cfg = { ...loadConfig(), ...patch }
  fs.writeFileSync(FILE, JSON.stringify(cfg, null, 2))
  return cfg
}
