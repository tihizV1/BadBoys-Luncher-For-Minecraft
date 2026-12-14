"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getManifest = getManifest;
exports.download = download;
exports.syncMods = syncMods;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const electron_1 = require("electron");
const config_1 = require("./config");
/** Télécharge ton manifeste distant, sinon retombe sur le manifeste embarqué. */
async function getManifest(url) {
    if (url) {
        try {
            const r = await fetch(url);
            if (r.ok)
                return await r.json();
        }
        catch { /* fallback */ }
    }
    return JSON.parse(fs_1.default.readFileSync(path_1.default.join(electron_1.app.getAppPath(), 'manifest.default.json'), 'utf8'));
}
async function download(url, dest) {
    const r = await fetch(url);
    if (!r.ok)
        throw new Error(`HTTP ${r.status} – ${url}`);
    fs_1.default.mkdirSync(path_1.default.dirname(dest), { recursive: true });
    fs_1.default.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
}
/** Cherche sur Modrinth la bonne version du mod (selon version MC + loader) et renvoie son lien direct. */
async function resolveModrinth(slug, mc, loader) {
    const q = `game_versions=${encodeURIComponent(JSON.stringify([mc]))}&loaders=${encodeURIComponent(JSON.stringify([loader]))}`;
    const r = await fetch(`https://api.modrinth.com/v2/project/${slug}/version?${q}`, { headers: { 'User-Agent': 'BadboysLauncher/0.1' } });
    if (!r.ok)
        throw new Error(`Modrinth "${slug}" introuvable`);
    const versions = await r.json();
    if (!versions.length)
        throw new Error(`"${slug}" n'existe pas pour ${mc} ${loader}`);
    const files = versions[0].files;
    return (files.find(f => f.primary) ?? files[0]).url;
}
/**
 * Prépare <instance>/mods : télécharge les jars manquants (bibliothèque),
 * retire les jars gérés par le launcher puis copie uniquement ceux activés.
 */
async function syncMods(p, enabled, instDir, log) {
    const lib = path_1.default.join(config_1.ROOT, 'mods-library', p.id);
    const dest = path_1.default.join(instDir, 'mods');
    fs_1.default.mkdirSync(lib, { recursive: true });
    fs_1.default.mkdirSync(dest, { recursive: true });
    for (const m of p.mods) { // nettoyage des jars gérés
        const f = path_1.default.join(dest, m.file);
        if (fs_1.default.existsSync(f))
            fs_1.default.unlinkSync(f);
    }
    for (const m of p.mods) {
        const on = enabled[m.id] ?? !!m.default;
        if (!on)
            continue;
        const src = path_1.default.join(lib, m.file);
        if (!fs_1.default.existsSync(src)) {
            log(`Téléchargement du mod ${m.name}…`);
            try {
                const url = m.modrinth ? await resolveModrinth(m.modrinth, p.mc, p.loader) : m.url;
                if (!url)
                    throw new Error(`pas de source : mets le fichier dans ${lib}`);
                await download(url, src);
            }
            catch (e) {
                log(`⚠ ${m.name} ignoré (${e.message})`);
                continue;
            }
        }
        fs_1.default.copyFileSync(src, path_1.default.join(dest, m.file));
    }
}
