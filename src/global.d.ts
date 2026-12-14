export {}
declare global { interface Window { api: { invoke: (ch: string, ...a: any[]) => Promise<any>; on: (ch: string, cb: (d: any) => void) => () => void } } }
