"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROOT = void 0;
exports.loadConfig = loadConfig;
exports.saveConfig = saveConfig;
const electron_1 = require("electron");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
exports.ROOT = path_1.default.join(electron_1.app.getPath('home'), '.badboyslauncher');
const FILE = path_1.default.join(exports.ROOT, 'config.json');
const DEFAULTS = { account: null, profile: 'pvp-1.20.4', ramGb: 4, javaPath: '', jvmFlags: true,
    fullscreen: false, width: 1280, height: 720, manifestUrl: '', mods: {}, lastPlayed: null, server: '', autoJoin: false, cape: '' };
function loadConfig() {
    fs_1.default.mkdirSync(exports.ROOT, { recursive: true });
    try {
        return { ...DEFAULTS, ...JSON.parse(fs_1.default.readFileSync(FILE, 'utf8')) };
    }
    catch {
        return { ...DEFAULTS };
    }
}
function saveConfig(patch) {
    const cfg = { ...loadConfig(), ...patch };
    fs_1.default.writeFileSync(FILE, JSON.stringify(cfg, null, 2));
    return cfg;
}
