import { useState } from 'react'
import { Ctx } from '../types'
import { Head } from '../components'

export default function Account({ cfg, update }: Ctx) {
  const [name, setName] = useState(cfg.account?.type === 'offline' ? cfg.account.name : '')
  const [err, setErr] = useState('')
  const wrap = async (fn: () => Promise<any>) => { setErr(''); try { await fn(); await update({}) } catch (e: any) { setErr(e.message.replace(/^Error invoking.*?Error: /, '')) } }
  return (
    <div className="max-w-xl p-10">
      <h2 className="text-3xl font-semibold">Compte</h2>
      {cfg.account && (
        <div className="card mt-6 flex items-center gap-4 p-5">
          <Head name={cfg.account.name} size={52} />
          <div className="flex-1"><div className="font-semibold">{cfg.account.name}</div>
            <div className="text-sm text-mute">{cfg.account.type === 'offline' ? 'Mode hors-ligne' : 'Compte Microsoft'}</div></div>
          <button className="text-sm text-mute hover:text-white" onClick={() => wrap(() => window.api.invoke('auth:logout'))}>Se déconnecter</button>
        </div>
      )}
      <div className="card mt-6 p-6">
        <h3 className="font-semibold">Compte Microsoft</h3>
        <p className="mb-4 mt-1 text-sm text-mute">Connexion officielle, nécessaire pour les serveurs en mode premium.</p>
        <button className="rounded-xl bg-edge px-5 py-2.5 hover:bg-neon/40" onClick={() => wrap(() => window.api.invoke('auth:microsoft'))}>Se connecter avec Microsoft</button>
      </div>
      <div className="card mt-4 p-6">
        <h3 className="font-semibold">Jouer en crack (hors-ligne)</h3>
        <p className="mb-4 mt-1 text-sm text-mute">Choisis un pseudo. Fonctionne en solo et sur les serveurs en mode hors-ligne.</p>
        <div className="flex gap-3">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Pseudo" maxLength={16}
            className="flex-1 rounded-xl border border-edge bg-ink px-4 py-2.5 outline-none focus:border-neon" />
          <button className="btn-neon rounded-xl px-5 py-2.5 font-medium" onClick={() => wrap(() => window.api.invoke('auth:offline', name))}>Valider</button>
        </div>
      </div>
      {err && <p className="mt-4 text-sm text-red-400">{err}</p>}
    </div>
  )
}
