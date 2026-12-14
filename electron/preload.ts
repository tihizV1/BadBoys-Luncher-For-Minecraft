import { contextBridge, ipcRenderer } from 'electron'
contextBridge.exposeInMainWorld('api', {
  invoke: (ch: string, ...a: any[]) => ipcRenderer.invoke(ch, ...a),
  on: (ch: string, cb: (d: any) => void) => {
    const h = (_e: any, d: any) => cb(d)
    ipcRenderer.on(ch, h)
    return () => ipcRenderer.removeListener(ch, h)
  },
})
