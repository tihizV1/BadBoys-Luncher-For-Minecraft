import { motion } from 'framer-motion'
export const Toggle = ({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) => (
  <button role="switch" aria-checked={on} onClick={() => onChange(!on)}
    className={`relative h-6 w-11 rounded-full transition-colors ${on ? 'bg-neon shadow-glow' : 'bg-edge'}`}>
    <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 32 }}
      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white ${on ? 'right-0.5' : 'left-0.5'}`} />
  </button>
)
export const Head = ({ name, size = 40 }: { name: string; size?: number }) => (
  <img src={`https://mc-heads.net/avatar/${name}/${size * 2}`} width={size} height={size} className="rounded-xl" alt="" />
)
