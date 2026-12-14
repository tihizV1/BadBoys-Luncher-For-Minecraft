import { useEffect, useState } from 'react'
import { Ctx } from '../types'

interface Cape { file: string; name: string; data: string }

export default function Cosmetics({ cfg, update }: Ctx) {
  const [capes, setCapes] = useState<Cape[]>([])
  useEffect(() => { window.api.invoke('cosmetics:list').then(setCapes) }, [])
  // Affiche uniquement la face avant de la cape (zone 10x16 du PNG 64x32), agrandie x8
  const Preview = ({ c }: { c: Cape }) => (
    <div style={{ width: 80, height: 128, backgroundImage: `url(${c.data})`, backgroundSize: '512px 256px',
      backgroundPosition: '-8px -8px', imageRendering: 'pixelated' }} className="rounded-md" />
  )
  return (
    <div className="p-10 pt-14">
      <h2 className="text-3xl font-semibold">Cosmétiques</h2>
      <p className="mt-1 max-w-xl text-mute">Choisis ta cape. Elle apparaît en jeu avec le mod CustomSkinLoader (profil 1.20.4). Elle est visible uniquement sur ton écran.</p>
      <div className="mt-8 flex flex-wrap gap-4">
        <button onClick={() => update({ cape: '' })}
          className={`card grid h-[190px] w-32 place-items-center text-mute ${cfg.cape === '' ? 'border-neon shadow-glow' : ''}`}>Aucune</button>
        {capes.map(c => (
          <button key={c.file} onClick={() => update({ cape: c.file })}
            className={`card flex w-32 flex-col items-center gap-3 p-3 ${cfg.cape === c.file ? 'border-neon shadow-glow' : ''}`}>
            <Preview c={c} /><span className="text-sm">{c.name}</span></button>))}
        <button onClick={async () => setCapes(await window.api.invoke('cosmetics:import'))}
          className="card grid h-[190px] w-32 place-items-center px-3 text-center text-sm text-mute hover:text-white">+ Importer une cape (PNG)</button>
      </div>
    </div>
  )
}
