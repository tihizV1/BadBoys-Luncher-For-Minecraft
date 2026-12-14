import { Crown } from 'lucide-react'
import { Ctx } from '../types'

export default function About({ manifest }: Ctx) {
  const news = manifest.news ?? []
  return (
    <div className="max-w-2xl p-10 pt-14">
      <div className="flex items-center gap-4"><Crown className="text-neon" size={48} strokeWidth={1.6} />
        <div><h2 className="text-3xl font-semibold">Badboys Launcher</h2><p className="text-mute">Version 0.1.0</p></div></div>
      <h3 className="mb-4 mt-10 text-xl font-semibold">Patch notes</h3>
      <div className="flex flex-col gap-3">
        {news.length === 0 && <p className="text-mute">Aucune actualité pour le moment.</p>}
        {news.map((n, i) => (
          <div key={i} className="card p-5">
            <div className="flex items-baseline justify-between"><span className="font-semibold">{n.title}</span>
              <span className="text-sm text-mute">{new Date(n.date).toLocaleDateString('fr-FR')}</span></div>
            <p className="mt-2 text-mute">{n.text}</p></div>))}
      </div>
      <p className="mt-10 text-sm text-mute">Badboys Launcher n'est pas affilié à Mojang ni à Microsoft. Minecraft est une marque de Mojang AB.</p>
    </div>
  )
}
