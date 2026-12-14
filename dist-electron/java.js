"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureJava = ensureJava;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const os_1 = __importDefault(require("os"));
const child_process_1 = require("child_process");
const extract_zip_1 = __importDefault(require("extract-zip"));
const config_1 = require("./config");
const mods_1 = require("./mods");
function find(dir, names) {
    for (const e of fs_1.default.readdirSync(dir, { withFileTypes: true })) {
        const p = path_1.default.join(dir, e.name);
        if (e.isDirectory()) {
            const r = find(p, names);
            if (r)
                return r;
        }
        else if (names.includes(e.name) && path_1.default.basename(dir) === 'bin')
            return p;
    }
    return null;
}
/** Java perso si défini, sinon JRE Temurin (Adoptium) téléchargé dans ~/.badboyslauncher/runtime. */
async function ensureJava(major, custom, log) {
    if (custom && fs_1.default.existsSync(custom))
        return custom;
    const dir = path_1.default.join(config_1.ROOT, 'runtime', `java${major}`);
    const bins = process.platform === 'win32' ? ['javaw.exe'] : ['java'];
    if (fs_1.default.existsSync(dir)) {
        const f = find(dir, bins);
        if (f)
            return f;
    }
    const osName = { win32: 'windows', darwin: 'mac', linux: 'linux' }[process.platform] ?? 'linux';
    const arch = os_1.default.arch() === 'arm64' ? 'aarch64' : 'x64';
    const url = `https://api.adoptium.net/v3/binary/latest/${major}/ga/${osName}/${arch}/jre/hotspot/normal/eclipse`;
    const archive = path_1.default.join(config_1.ROOT, 'runtime', `java${major}.${osName === 'windows' ? 'zip' : 'tar.gz'}`);
    log(`Téléchargement de Java ${major}…`);
    await (0, mods_1.download)(url, archive);
    fs_1.default.mkdirSync(dir, { recursive: true });
    if (osName === 'windows')
        await (0, extract_zip_1.default)(archive, { dir });
    else
        (0, child_process_1.execFileSync)('tar', ['-xzf', archive, '-C', dir]);
    fs_1.default.unlinkSync(archive);
    const f = find(dir, bins);
    if (!f)
        throw new Error('Java introuvable après extraction');
    return f;
}
