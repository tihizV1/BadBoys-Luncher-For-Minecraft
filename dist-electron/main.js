"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const os_1 = __importDefault(require("os"));
const msmc_1 = require("msmc");
const config_1 = require("./config");
const mods_1 = require("./mods");
const launcher_1 = require("./launcher");
let win;
const DEV = !electron_1.app.isPackaged;
function createWindow() {
    win = new electron_1.BrowserWindow({
        width: 1280, height: 760, minWidth: 1000, minHeight: 640,
        frame: false, icon: path_1.default.join(electron_1.app.getAppPath(), 'build/icon.png'), backgroundColor: '#06050d', show: false,
        webPreferences: { preload: path_1.default.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
    });
    DEV ? win.loadURL('http://localhost:5173') : win.loadFile(path_1.default.join(__dirname, '../dist/index.html'));
    win.once('ready-to-show', () => win.show());
}
/** Dossier des capes de l'utilisateur ; y copie les capes fournies avec le launcher. */
function capesDir() {
    const d = path_1.default.join(config_1.ROOT, 'capes');
    fs_1.default.mkdirSync(d, { recursive: true });
    const src = path_1.default.join(electron_1.app.getAppPath(), 'capes');
    if (fs_1.default.existsSync(src))
        for (const f of fs_1.default.readdirSync(src))
            if (!fs_1.default.existsSync(path_1.default.join(d, f)))
                fs_1.default.copyFileSync(path_1.default.join(src, f), path_1.default.join(d, f));
    return d;
}
function listCapes() {
    const d = capesDir();
    return fs_1.default.readdirSync(d).filter(f => f.toLowerCase().endsWith('.png')).map(f => ({
        file: f, name: f.replace(/\.png$/i, ''), data: 'data:image/png;base64,' + fs_1.default.readFileSync(path_1.default.join(d, f)).toString('base64')
    }));
}
electron_1.app.whenReady().then(() => {
    createWindow();
    // --- Fenêtre sans bordure ---
    electron_1.ipcMain.handle('win:minimize', () => win.minimize());
    electron_1.ipcMain.handle('win:maximize', () => (win.isMaximized() ? win.unmaximize() : win.maximize()));
    electron_1.ipcMain.handle('win:close', () => win.close());
    // --- Config / système / manifeste ---
    electron_1.ipcMain.handle('config:get', () => (0, config_1.loadConfig)());
    electron_1.ipcMain.handle('config:set', (_e, patch) => (0, config_1.saveConfig)(patch));
    electron_1.ipcMain.handle('system:ram', () => Math.floor(os_1.default.totalmem() / 1024 ** 3));
    electron_1.ipcMain.handle('manifest:get', () => (0, mods_1.getManifest)((0, config_1.loadConfig)().manifestUrl));
    // --- Comptes ---
    electron_1.ipcMain.handle('auth:offline', (_e, name) => {
        const acc = (0, launcher_1.offlineAccount)(name.trim());
        (0, config_1.saveConfig)({ account: acc });
        return acc;
    });
    electron_1.ipcMain.handle('auth:microsoft', async () => {
        const xbox = await new msmc_1.Auth('select_account').launch('electron');
        const mc = await xbox.getMinecraft();
        const acc = { type: 'microsoft', name: mc.profile.name, uuid: mc.profile.id, mclc: mc.mclc() };
        (0, config_1.saveConfig)({ account: acc });
        return acc;
    });
    electron_1.ipcMain.handle('auth:logout', () => { (0, config_1.saveConfig)({ account: null }); });
    // --- Cosmétiques (capes) ---
    electron_1.ipcMain.handle('cosmetics:list', () => listCapes());
    electron_1.ipcMain.handle('cosmetics:import', async () => {
        const r = await electron_1.dialog.showOpenDialog(win, { filters: [{ name: 'Cape (PNG)', extensions: ['png'] }], properties: ['openFile'] });
        if (!r.canceled)
            fs_1.default.copyFileSync(r.filePaths[0], path_1.default.join(capesDir(), path_1.default.basename(r.filePaths[0])));
        return listCapes();
    });
    // --- Lancement ---
    electron_1.ipcMain.handle('launch:play', async () => {
        try {
            const cfg = (0, config_1.loadConfig)();
            await (0, launcher_1.play)(win, cfg, await (0, mods_1.getManifest)(cfg.manifestUrl));
            return { ok: true };
        }
        catch (e) {
            return { ok: false, error: e.message };
        }
    });
});
electron_1.app.on('window-all-closed', () => electron_1.app.quit());
