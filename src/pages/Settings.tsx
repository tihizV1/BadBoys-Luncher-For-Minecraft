import { useEffect, useState } from 'react'
import { Ctx } from '../types'
import { Toggle } from '../components'

const Row = ({ label, children }: any) => <div className="flex items-center justify-between gap-6 border-b border-edge/60 py-4 last:border-0"><span>{label}</span>{children}</div>
const field = 'w-72 rounded-xl border border-edge bg-ink px-3 py-2 text-sm outline-none focus:border-neon'

export default function Settings({ cfg, update }: Ctx) {
  const [total, setTotal] = useState(16)
  useEffect(() => { window.api.invoke('system:ram').then(setTotal) }, [])
  const max = Math.max(2, Math.min(16, total))
  return (
    <div className="max-w-2xl p-10">
      <h2 className="text-3xl font-semibold">Paramètres</h2>
      <div className="card mt-6 px-6">
        <Row label={<>Mémoire (RAM)<div className="text-xs text-mute">{total} Go détectés sur ce PC</div></>}>
          <div className="flex items-center gap-3"><input type="range" min={2} max={max} value={Math.min(cfg.ramGb, max)} onChange={e => update({ ramGb: +e.target.value })} className="w-52" />
            <span className="w-12 text-right font-semibold">{cfg.ramGb} Go</span></div>
        </Row>
        <Row label="Arguments JVM optimisés (Aikar / G1GC)"><Toggle on={cfg.jvmFlags} onChange={v => update({ jvmFlags: v })} /></Row>
        <Row label={<>Chemin de Java<div className="text-xs text-mute">Vide = téléchargement automatique (8 / 17 / 21)</div></>}>
          <input className={field} value={cfg.javaPath} onChange={e => update({ javaPath: e.target.value })} placeholder="Automatique" /></Row>
        <Row label={<>Serveur favori<div className="text-xs text-mute">Ex : play.monserveur.fr ou ip:port</div></>}>
          <input className={field} value={cfg.server} onChange={e => update({ server: e.target.value })} placeholder="play.monserveur.fr" /></Row>
        <Row label="Rejoindre le serveur automatiquement"><Toggle on={cfg.autoJoin} onChange={v => update({ autoJoin: v })} /></Row>
        <Row label="Plein écran"><Toggle on={cfg.fullscreen} onChange={v => update({ fullscreen: v })} /></Row>
        <Row label="Résolution">
          <div className="flex items-center gap-2"><input type="number" className="w-24 rounded-xl border border-edge bg-ink px-3 py-2 text-sm" value={cfg.width} onChange={e => update({ width: +e.target.value })} />
            ×<input type="number" className="w-24 rounded-xl border border-edge bg-ink px-3 py-2 text-sm" value={cfg.height} onChange={e => update({ height: +e.target.value })} /></div></Row>
        <Row label={<>URL du manifeste<div className="text-xs text-mute">Ton fichier JSON hébergé (vide = manifeste intégré)</div></>}>
          <input className={field} value={cfg.manifestUrl} onChange={e => update({ manifestUrl: e.target.value })} placeholder="https://…/manifest.json" /></Row>
      </div>
    </div>
  )
}
