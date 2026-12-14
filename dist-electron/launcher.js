"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.offlineAccount = offlineAccount;
exports.play = play;
const electron_1 = require("electron");
const fs_1 = __importDefault(require("fs"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const extract_zip_1 = __importDefault(require("extract-zip"));
const path_1 = __importDefault(require("path"));
const minecraft_launcher_core_1 = require("minecraft-launcher-core");
const config_1 = require("./config");
const mods_1 = require("./mods");
const java_1 = require("./java");
const run = (0, util_1.promisify)(child_process_1.execFile);
/** Télécharge le jar + json vanilla (requis par l'installateur Forge). */
async function ensureVanilla(mc, shared) {
    const dir = path_1.default.join(shared, 'versions', mc);
    const jar = path_1.default.join(dir, `${mc}.jar`);
    if (fs_1.default.existsSync(jar) && fs_1.default.existsSync(path_1.default.join(dir, `${mc}.json`)))
        return;
    const man = await (await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json')).json();
    const v = man.versions.find((x) => x.id === mc);
    const j = await (await fetch(v.url)).json();
    fs_1.default.mkdirSync(dir, { recursive: true });
    fs_1.default.writeFileSync(path_1.default.join(dir, `${mc}.json`), JSON.stringify(j));
    await (0, mods_1.download)(j.downloads.client.url, jar);
}
/** Installe Forge (ancien format) sans lancer l'installateur : lit install_profile.json, copie le jar universel et télécharge les libs. */
async function installForge(installer, verId, shared, log) {
    const tmp = path_1.default.join(config_1.ROOT, 'tmp-forge');
    fs_1.default.rmSync(tmp, { recursive: true, force: true });
    await (0, extract_zip_1.default)(installer, { dir: tmp });
    const prof = JSON.parse(fs_1.default.readFileSync(path_1.default.join(tmp, 'install_profile.json'), 'utf8'));
    const vi = prof.versionInfo;
    vi.id = verId;
    const rel = (name) => { const [g, a, v] = name.split(':'); return `${g.replace(/\./g, '/')}/${a}/${v}/${a}-${v}.jar`; };
    const libs = path_1.default.join(shared, 'libraries');
    // jar universel de Forge (embarqué dans l'installateur)
    const uni = path_1.default.join(libs, rel(prof.install.path));
    fs_1.default.mkdirSync(path_1.default.dirname(uni), { recursive: true });
    fs_1.default.copyFileSync(path_1.default.join(tmp, prof.install.filePath), uni);
    // librairies requises par Forge (launchwrapper, asm, scala…)
    for (const lib of vi.libraries) {
        if (lib.name === prof.install.path)
            continue;
        const dest = path_1.default.join(libs, rel(lib.name));
        if (fs_1.default.existsSync(dest))
            continue;
        const base = (lib.url ?? 'https://libraries.minecraft.net/')
            .replace('http://files.minecraftforge.net/maven/', 'https://maven.minecraftforge.net/').replace(/^http:/, 'https:');
        log(`Librairie ${lib.name.split(':')[1]}…`);
        try {
            await (0, mods_1.download)(base + rel(lib.name), dest);
        }
        catch {
            try {
                await (0, mods_1.download)('https://libraries.minecraft.net/' + rel(lib.name), dest);
            }
            catch {
                log(`⚠ ${lib.name} introuvable`);
            }
        }
    }
    const dir = path_1.default.join(shared, 'versions', verId);
    fs_1.default.mkdirSync(dir, { recursive: true });
    fs_1.default.writeFileSync(path_1.default.join(dir, `${verId}.json`), JSON.stringify(vi));
    fs_1.default.rmSync(tmp, { recursive: true, force: true });
}
/** Place la cape choisie là où CustomSkinLoader la lit (LocalSkin/capes/<pseudo>.png). */
function syncCape(cfg, instDir) {
    if (!cfg.account)
        return;
    const dir = path_1.default.join(instDir, 'CustomSkinLoader', 'LocalSkin', 'capes');
    fs_1.default.mkdirSync(dir, { recursive: true });
    const dest = path_1.default.join(dir, `${cfg.account.name}.png`);
    if (fs_1.default.existsSync(dest))
        fs_1.default.unlinkSync(dest);
    const src = cfg.cape ? path_1.default.join(config_1.ROOT, 'capes', cfg.cape) : '';
    if (src && fs_1.default.existsSync(src))
        fs_1.default.copyFileSync(src, dest);
}
/** Réglages "fluides" (style OptiFine) appliqués UNE fois par profil, sans écraser les autres options du joueur. */
function applyPreset(instDir, mc) {
    const marker = path_1.default.join(instDir, '.bb-preset');
    if (fs_1.default.existsSync(marker))
        return;
    const modern = +mc.split('.')[1] >= 20;
    const preset = modern
        ? { renderDistance: '8', simulationDistance: '6', graphicsMode: '0', particles: '2', maxFps: '260', enableVsync: 'false',
            entityDistanceScaling: '0.75', biomeBlendRadius: '1', mipmapLevels: '2', bobView: 'false', entityShadows: 'false', renderClouds: '"false"' }
        : { renderDistance: '8', fancyGraphics: 'false', particles: '2', maxFps: '260', enableVsync: 'false',
            viewBobbing: 'false', ao: '0', entityShadows: 'false', mipmapLevels: '2', clouds: 'false' };
    const file = path_1.default.join(instDir, 'options.txt');
    const lines = fs_1.default.existsSync(file) ? fs_1.default.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean) : [];
    for (const [k, v] of Object.entries(preset)) {
        const i = lines.findIndex(l => l.startsWith(k + ':'));
        if (i >= 0)
            lines[i] = `${k}:${v}`;
        else
            lines.push(`${k}:${v}`);
    }
    fs_1.default.writeFileSync(file, lines.join('\n') + '\n');
    fs_1.default.writeFileSync(marker, '1');
}
/** Écran de chargement Forge (1.8.9) aux couleurs Badboys, via config/splash.properties. Appliqué une fois. */
function applySplash(instDir, mc) {
    if (+mc.split('.')[1] >= 20)
        return; // 1.20+ : géré par le mod
    const marker = path_1.default.join(instDir, '.bb-splash');
    if (fs_1.default.existsSync(marker))
        return;
    const dir = path_1.default.join(instDir, 'config');
    fs_1.default.mkdirSync(dir, { recursive: true });
    const file = path_1.default.join(dir, 'splash.properties');
    const vals = { background: '0x0B0818', fontColor: '0xB57BFF', barBackgroundColor: '0x1A1438',
        barBorderColor: '0x8B3DFF', barColor: '0x8B3DFF' };
    const lines = fs_1.default.existsSync(file) ? fs_1.default.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean) : [];
    for (const [k, v] of Object.entries(vals)) {
        const i = lines.findIndex(l => l.startsWith(k + '='));
        if (i >= 0)
            lines[i] = `${k}=${v}`;
        else
            lines.push(`${k}=${v}`);
    }
    fs_1.default.writeFileSync(file, lines.join('\n') + '\n');
    fs_1.default.writeFileSync(marker, '1');
}
/** 1.8.9 : remplace le logo Mojang du chargement par la couronne Badboys (patch du jar client). */
function patchMojangLogo(shared, mc) {
    if (+mc.split('.')[1] >= 20)
        return;
    const jar = path_1.default.join(shared, 'versions', mc, `${mc}.jar`);
    const png = path_1.default.join(electron_1.app.getAppPath(), 'assets', 'mojang.png');
    if (!fs_1.default.existsSync(jar) || !fs_1.default.existsSync(png))
        return;
    try {
        const AdmZip = require('adm-zip');
        const entry = 'assets/minecraft/textures/gui/title/mojang.png';
        const data = fs_1.default.readFileSync(png);
        const zip = new AdmZip(jar);
        const e = zip.getEntry(entry);
        if (e && e.header.size === data.length)
            return; // déjà patché
        zip.updateFile(entry, data);
        zip.writeZip(jar);
    }
    catch { /* non bloquant */ }
}
// Flags d'Aikar (G1GC) – anti-freeze
const AIKAR = ['-XX:+UseG1GC', '-XX:+ParallelRefProcEnabled', '-XX:MaxGCPauseMillis=200', '-XX:+UnlockExperimentalVMOptions',
    '-XX:+DisableExplicitGC', '-XX:+AlwaysPreTouch', '-XX:G1NewSizePercent=30', '-XX:G1MaxNewSizePercent=40',
    '-XX:G1HeapRegionSize=8M', '-XX:G1ReservePercent=20', '-XX:G1HeapWastePercent=5', '-XX:G1MixedGCCountTarget=4',
    '-XX:InitiatingHeapOccupancyPercent=15', '-XX:G1MixedGCLiveThresholdPercent=90', '-XX:G1RSetUpdatingPauseTimePercent=5',
    '-XX:SurvivorRatio=32', '-XX:+PerfDisableSharedMem', '-XX:MaxTenuringThreshold=1'];
/** Compte hors-ligne ("crack") : UUID généré depuis le pseudo, aucune connexion Microsoft. */
function offlineAccount(name) {
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name))
        throw new Error('Pseudo invalide (3-16 caractères : lettres, chiffres, _)');
    const auth = minecraft_launcher_core_1.Authenticator.getAuth(name);
    return { type: 'offline', name, uuid: auth.uuid };
}
async function play(win, cfg, manifest) {
    const send = (ch, d) => !win.isDestroyed() && win.webContents.send(ch, d);
    const log = (m) => send('launch:progress', { task: m, pct: null });
    const profile = manifest.profiles.find(p => p.id === cfg.profile);
    if (!profile)
        throw new Error('Profil introuvable');
    if (!cfg.account)
        throw new Error('Aucun compte sélectionné');
    const instDir = path_1.default.join(config_1.ROOT, 'instances', profile.id);
    const shared = path_1.default.join(config_1.ROOT, 'shared');
    fs_1.default.mkdirSync(instDir, { recursive: true });
    // 1. Auth : offline (crack) ou Microsoft (token MCLC déjà stocké par msmc)
    const authorization = cfg.account.type === 'offline'
        ? minecraft_launcher_core_1.Authenticator.getAuth(cfg.account.name)
        : cfg.account.mclc;
    // 2. Java
    const javaPath = await (0, java_1.ensureJava)(profile.java, cfg.javaPath, log);
    // 3. Mods ON/OFF
    log('Vérification des mods…');
    await (0, mods_1.syncMods)(profile, cfg.mods[profile.id] ?? {}, instDir, log);
    syncCape(cfg, instDir);
    applyPreset(instDir, profile.mc);
    applySplash(instDir, profile.mc);
    patchMojangLogo(shared, profile.mc);
    // 4. Loader
    const version = { number: profile.mc, type: 'release' };
    const opts = {
        authorization, root: shared, javaPath, version,
        overrides: { gameDirectory: instDir },
        memory: { max: `${cfg.ramGb}G`, min: `${cfg.ramGb}G` },
        customArgs: cfg.jvmFlags ? AIKAR : [],
        window: cfg.fullscreen ? { fullscreen: true } : { width: cfg.width, height: cfg.height },
    };
    if (cfg.autoJoin && cfg.server.trim()) { // connexion directe au serveur favori
        const [host, port = '25565'] = cfg.server.trim().split(':');
        if (+profile.mc.split('.')[1] >= 20)
            opts.quickPlay = { type: 'multiplayer', identifier: `${host}:${port}` };
        else
            opts.server = { host, port };
    }
    if (profile.loader === 'fabric') {
        log('Préparation de Fabric…');
        const base = `https://meta.fabricmc.net/v2/versions/loader/${profile.mc}`;
        const loaders = await (await fetch(base)).json();
        const profJson = await (await fetch(`${base}/${loaders[0].loader.version}/profile/json`)).json();
        const dir = path_1.default.join(shared, 'versions', profJson.id);
        fs_1.default.mkdirSync(dir, { recursive: true });
        fs_1.default.writeFileSync(path_1.default.join(dir, `${profJson.id}.json`), JSON.stringify(profJson));
        version.custom = profJson.id;
    }
    else if (profile.loader === 'forge' && profile.forge) {
        const f = path_1.default.join(config_1.ROOT, 'forge', profile.forge.file);
        if (!fs_1.default.existsSync(f)) {
            log('Téléchargement de Forge…');
            await (0, mods_1.download)(profile.forge.url, f);
        }
        const verId = profile.forge.versionId;
        if (!fs_1.default.existsSync(path_1.default.join(shared, 'versions', verId, `${verId}.json`))) {
            log('Installation de Forge (1 à 2 minutes)…');
            await installForge(f, verId, shared, log);
        }
        version.custom = verId;
    }
    // 5. Lancement
    const mc = new minecraft_launcher_core_1.Client();
    mc.on('progress', (e) => send('launch:progress', { task: `Chargement ${e.type}`, pct: e.total ? Math.round(e.task / e.total * 100) : null }));
    mc.on('package-extract', () => log('Extraction des natives…'));
    mc.on('debug', (m) => console.log('[MCLC]', m));
    mc.on('data', (m) => { console.log(m); send('launch:log', m); });
    mc.on('close', (code) => send('launch:closed', code));
    const proc = await mc.launch(opts);
    if (!proc)
        throw new Error('Échec du lancement (voir la console)');
    (0, config_1.saveConfig)({ lastPlayed: Date.now() });
    send('launch:progress', { task: 'Minecraft démarre…', pct: 100 });
}
