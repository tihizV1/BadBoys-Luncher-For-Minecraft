import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import fs from 'fs'
import path from 'path'
import os from 'os'
import { Auth } from 'msmc'
import { loadConfig, saveConfig, ROOT } from './config'
import { getManifest } from './mods'
import { offlineAccount, play } from './launcher'

let win: BrowserWindow
const DEV = !app.isPackaged

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 760, minWidth: 1000, minHeight: 640,
    frame: false, icon: path.join(app.getAppPath(), 'build/icon.png'), backgroundColor: '#06050d', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  })
  DEV ? win.loadURL('http://localhost:5173') : win.loadFile(path.join(__dirname, '../dist/index.html'))
  win.once('ready-to-show', () => win.show())
}

/** Dossier des capes de l'utilisateur ; y copie les capes fournies avec le launcher. */
function capesDir() {
  const d = path.join(ROOT, 'capes'); fs.mkdirSync(d, { recursive: true })
  const src = path.join(app.getAppPath(), 'capes')
  if (fs.existsSync(src)) for (const f of fs.readdirSync(src)) if (!fs.existsSync(path.join(d, f))) fs.copyFileSync(path.join(src, f), path.join(d, f))
  return d
}
function listCapes() {
  const d = capesDir()
  return fs.readdirSync(d).filter(f => f.toLowerCase().endsWith('.png')).map(f => ({
    file: f, name: f.replace(/\.png$/i, ''), data: 'data:image/png;base64,' + fs.readFileSync(path.join(d, f)).toString('base64') }))
}

app.whenReady().then(() => {
  createWindow()

  // --- Fenêtre sans bordure ---
  ipcMain.handle('win:minimize', () => win.minimize())
  ipcMain.handle('win:maximize', () => (win.isMaximized() ? win.unmaximize() : win.maximize()))
  ipcMain.handle('win:close', () => win.close())

  // --- Config / système / manifeste ---
  ipcMain.handle('config:get', () => loadConfig())
  ipcMain.handle('config:set', (_e, patch) => saveConfig(patch))
  ipcMain.handle('system:ram', () => Math.floor(os.totalmem() / 1024 ** 3))
  ipcMain.handle('manifest:get', () => getManifest(loadConfig().manifestUrl))

  // --- Comptes ---
  ipcMain.handle('auth:offline', (_e, name: string) => {   // mode crack
    const acc = offlineAccount(name.trim())
    saveConfig({ account: acc }); return acc
  })
  ipcMain.handle('auth:microsoft', async () => {            // compte officiel
    const xbox = await new Auth('select_account').launch('electron')
    const mc = await xbox.getMinecraft()
    const acc = { type: 'microsoft' as const, name: mc.profile!.name, uuid: mc.profile!.id, mclc: mc.mclc() }
    saveConfig({ account: acc }); return acc
  })
  ipcMain.handle('auth:logout', () => { saveConfig({ account: null }) })

  // --- Cosmétiques (capes) ---
  ipcMain.handle('cosmetics:list', () => listCapes())
  ipcMain.handle('cosmetics:import', async () => {
    const r = await dialog.showOpenDialog(win, { filters: [{ name: 'Cape (PNG)', extensions: ['png'] }], properties: ['openFile'] })
    if (!r.canceled) fs.copyFileSync(r.filePaths[0], path.join(capesDir(), path.basename(r.filePaths[0])))
    return listCapes()
  })

  // --- Lancement ---
  ipcMain.handle('launch:play', async () => {
    try {
      const cfg = loadConfig()
      await play(win, cfg, await getManifest(cfg.manifestUrl))
      return { ok: true }
    } catch (e: any) { return { ok: false, error: e.message } }
  })
})
app.on('window-all-closed', () => app.quit())
