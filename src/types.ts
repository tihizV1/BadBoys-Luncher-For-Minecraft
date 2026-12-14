export interface Account { type: 'offline' | 'microsoft'; name: string }
export interface Config { account: Account | null; profile: string; ramGb: number; javaPath: string; jvmFlags: boolean;
  fullscreen: boolean; width: number; height: number; manifestUrl: string; mods: Record<string, Record<string, boolean>>; lastPlayed: number | null; server: string; autoJoin: boolean; cape: string }
export interface Mod { id: string; name: string; default?: boolean }
export interface Profile { id: string; name: string; mc: string; loader: string; java: number; mods: Mod[] }
export interface News { date: string; title: string; text: string }
export interface Manifest { profiles: Profile[]; news?: News[] }
export interface Ctx { cfg: Config; manifest: Manifest; update: (p: Partial<Config>) => Promise<void> }
