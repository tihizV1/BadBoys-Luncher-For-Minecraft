import { Ctx } from '../types'
import { Toggle } from '../components'

export default function Mods({ cfg, manifest, update }: Ctx) {
  const p = manifest.profiles.find(x => x.id === cfg.profile)!
  const state = cfg.mods[p.id] ?? {}
  const set = (id: string, v: boolean) => update({ mods: { ...cfg.mods, [p.id]: { ...state, [id]: v } } })
  return (
    <div className="p-10">
      <h2 className="text-3xl font-semibold">Mods PvP</h2>
      <p className="mt-1 text-mute">{p.name} — les mods désactivés sont retirés du dossier /mods au lancement.</p>
      <div className="mt-8 grid grid-cols-2 gap-4">
        {p.mods.map(m => (
          <div key={m.id} className="card flex items-center justify-between px-6 py-5">
            <span className="font-medium">{m.name}</span>
            <Toggle on={state[m.id] ?? !!m.default} onChange={v => set(m.id, v)} />
          </div>
        ))}
      </div>
    </div>
  )
}
