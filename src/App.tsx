import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Home, Layers, Puzzle, Settings as Cog, Play, Minus, Square, X, Crown, ChevronDown, Clock, Info, Sparkles } from 'lucide-react'
import { Config, Manifest, Ctx } from './types'
import { Head } from './components'
import Mods from './pages/Mods'
import SettingsPage from './pages/Settings'
import Account from './pages/Account'
import About from './pages/About'
import Cosmetics from './pages/Cosmetics'

type Page = 'home' | 'versions' | 'mods' | 'cosmetics' | 'settings' | 'about' | 'account'
const NAV: [Page, string, any][] = [['home', 'Accueil', Home], ['versions', 'Versions', Layers], ['mods', 'Mods', Puzzle], ['cosmetics', 'Cosmétiques', Sparkles], ['settings', 'Paramètres', Cog], ['about', 'À propos', Info]]

export default function App() {
  const [cfg, setCfg] = useState<Config | null>(null)
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [page, setPage] = useState<Page>('home')
  const [prog, setProg] = useState<{ task: string; pct: number | null } | null>(null)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    window.api.invoke('config:get').then(setCfg)
    window.api.invoke('manifest:get').then(setManifest)
    const off = [
      window.api.on('launch:progress', p => setProg(prev => ({ task: p.task, pct: p.pct ?? prev?.pct ?? null }))),
      window.api.on('launch:closed', () => { setPlaying(false); setProg(null) }),
    ]
    return () => off.forEach(f => f())
  }, [])

  if (!cfg || !manifest) return <div className="grid h-full place-items-center text-mute">Chargement…</div>

  const update = async (patch: Partial<Config>) => {
    setCfg(await window.api.invoke('config:set', patch))
    if ('manifestUrl' in patch) setManifest(await window.api.invoke('manifest:get'))
  }
  const ctx: Ctx = { cfg, manifest, update }
  const profile = manifest.profiles.find(p => p.id === cfg.profile) ?? manifest.profiles[0]

  const play = async () => {
    if (!cfg.account) return setPage('account')
    setError(''); setPlaying(true); setProg({ task: 'Préparation…', pct: 0 })
    const r = await window.api.invoke('launch:play')
    if (!r.ok) { setError(r.error); setPlaying(false); setProg(null) }
  }

  return (
    <div className="relative flex h-full gap-3 bg-[radial-gradient(ellipse_at_80%_10%,#2a1260_0%,#06050d_55%)] p-3">
      {/* Sidebar */}
      <aside className="card drag flex w-52 shrink-0 flex-col p-4">
        <div className="mb-8 mt-3 text-center"><Crown className="mx-auto text-neon" size={44} strokeWidth={1.6} />
          <div className="mt-1 text-xl font-bold leading-none">BadBoys</div><div className="font-semibold text-neon">Launcher</div></div>
        <nav className="nodrag flex flex-col gap-1">
          {NAV.map(([id, label, Icon]) => (
            <button key={id} onClick={() => setPage(id)}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-colors ${page === id ? 'bg-gradient-to-r from-neon/50 to-indigo2/40 text-white' : 'text-mute hover:bg-edge/50'}`}>
              <Icon size={19} />{label}</button>))}
        </nav>
        <button onClick={() => setPage('account')} className="nodrag mt-auto flex items-center gap-3 rounded-xl border border-edge bg-ink/60 p-2.5 text-left">
          <Head name={cfg.account?.name ?? 'Steve'} size={34} />
          <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{cfg.account?.name ?? 'Connexion'}</div>
            <div className="text-xs text-green-400">{cfg.account ? (cfg.account.type === 'offline' ? 'Hors-ligne' : 'En ligne') : 'Aucun compte'}</div></div>
          <ChevronDown size={14} className="text-mute" />
        </button>
      </aside>

      {/* Contenu */}
      <main className="card relative flex-1 overflow-y-auto">
        <div className="drag absolute inset-x-0 top-0 z-10 flex h-10 justify-end">
          {[[Minus, 'minimize'], [Square, 'maximize'], [X, 'close']].map(([I, a]: any) => (
            <button key={a} onClick={() => window.api.invoke('win:' + a)} className="nodrag grid w-12 place-items-center text-mute hover:text-white"><I size={15} /></button>))}
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={page} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            {page === 'home' && (
              <div className="p-10 pt-14">
                <p className="text-xl text-mute">Bienvenue sur</p>
                <h1 className="text-6xl font-bold tracking-tight">BadBoys <span className="text-neon">Launcher</span></h1>
                <p className="mt-3 text-xl text-mute">Joue. Explore. Profite.</p>

                <div className="mt-12 flex items-stretch gap-4">
                  <button disabled={playing} onClick={play}
                    className="btn-neon flex h-[76px] w-[400px] items-center justify-center gap-3 rounded-2xl text-2xl font-semibold transition-transform hover:scale-[1.02] disabled:opacity-60">
                    <Play fill="white" size={26} />{playing ? 'En cours…' : 'Jouer'}</button>
                  <select value={profile.id} onChange={e => update({ profile: e.target.value })}
                    className="rounded-2xl border border-edge bg-panel px-5 text-lg outline-none">
                    {manifest.profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                </div>

                {prog && (
                  <div className="mt-5 max-w-[620px]">
                    <div className="mb-1.5 flex justify-between text-sm text-mute"><span>{prog.task}</span><span>{prog.pct != null ? prog.pct + ' %' : ''}</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-edge"><motion.div className="h-full bg-gradient-to-r from-neon to-indigo2" animate={{ width: (prog.pct ?? 8) + '%' }} /></div>
                  </div>)}
                {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

                <div className="mt-12 grid max-w-4xl grid-cols-3 gap-4">
                  <div className="card p-5"><div className="flex items-center gap-2 font-medium"><Clock size={18} className="text-neon" />Dernière session</div>
                    <p className="mt-3 text-mute">{cfg.lastPlayed ? new Date(cfg.lastPlayed).toLocaleString('fr-FR') : 'Pas encore de partie'}<br />{cfg.server ? `Serveur : ${cfg.server}` : 'Aucun serveur'}</p></div>
                  <div className="card p-5"><div className="flex items-center gap-2 font-medium"><Layers size={18} className="text-neon" />Profil</div>
                    <p className="mt-3 text-mute">{profile.name}<br />{profile.loader} · Java {profile.java}</p></div>
                  <button onClick={() => setPage('mods')} className="card p-5 text-left"><div className="flex items-center gap-2 font-medium"><Puzzle size={18} className="text-neon" />Mods</div>
                    <p className="mt-3 text-mute">{profile.mods.filter(m => (cfg.mods[profile.id]?.[m.id] ?? m.default)).length} / {profile.mods.length} actifs</p></button>
                </div>
              </div>)}
            {page === 'versions' && (
              <div className="p-10 pt-14"><h2 className="text-3xl font-semibold">Versions optimisées</h2>
                <div className="mt-8 grid grid-cols-2 gap-4">
                  {manifest.profiles.map(p => (
                    <button key={p.id} onClick={() => { update({ profile: p.id }); setPage('home') }}
                      className={`card p-6 text-left ${p.id === cfg.profile ? 'border-neon shadow-glow' : ''}`}>
                      <div className="text-xl font-semibold">{p.name}</div>
                      <div className="mt-1 text-mute">Minecraft {p.mc} · {p.loader} · Java {p.java}</div></button>))}
                </div></div>)}
            {page === 'mods' && <Mods {...ctx} />}
            {page === 'settings' && <SettingsPage {...ctx} />}
            {page === 'cosmetics' && <Cosmetics {...ctx} />}
            {page === 'about' && <About {...ctx} />}
            {page === 'account' && <Account {...ctx} />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  )
}
