"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
electron_1.contextBridge.exposeInMainWorld('api', {
    invoke: (ch, ...a) => electron_1.ipcRenderer.invoke(ch, ...a),
    on: (ch, cb) => {
        const h = (_e, d) => cb(d);
        electron_1.ipcRenderer.on(ch, h);
        return () => electron_1.ipcRenderer.removeListener(ch, h);
    },
});
