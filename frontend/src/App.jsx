import { ChartColumn, FlaskConical, PhoneCall, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import Architecture from './components/Architecture.jsx'
import CallSimulator from './components/CallSimulator.jsx'
import Playground from './components/Playground.jsx'
import { getHealth } from './lib/api.js'

const TABS = [
  { id: 'call', label: 'Jonli Call-Markaz Simulyatori', icon: PhoneCall, view: CallSimulator },
  { id: 'playground', label: 'STT va TTS Playground', icon: FlaskConical, view: Playground },
  { id: 'metrics', label: 'Metrikalar va arxitektura', icon: ChartColumn, view: Architecture },
]

function useHealth() {
  const [health, setHealth] = useState({ state: 'checking' })
  useEffect(() => {
    const controller = new AbortController()
    async function check() {
      try {
        const data = await getHealth(controller.signal)
        setHealth({ state: 'online', ...data })
      } catch {
        if (!controller.signal.aborted) setHealth({ state: 'offline' })
      }
    }
    check()
    const timer = setInterval(check, 15_000)
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [])
  return health
}

const STATUS = {
  checking: ['bg-stone-400', 'Tekshirilmoqda'],
  online: ['bg-emerald-400', 'Server ishlayapti'],
  offline: ['bg-red-400', 'Server oʻchiq'],
}

export default function App() {
  const [active, setActive] = useState('call')
  const health = useHealth()
  const [dot, statusText] = STATUS[health.state]

  function onKeyDown(event) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    const index = TABS.findIndex((tab) => tab.id === active)
    const next = TABS[(index + step + TABS.length) % TABS.length].id
    setActive(next)
    document.getElementById(`tab-${next}`).focus()
  }

  return (
    <>
      <header className="bg-pine-900 text-white">
        <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Ovozli bank yordamchisi</h1>
              <p className="mt-2 max-w-xl text-pine-200">
                Mijoz savolini oʻzbek tilida tinglaydi, javobni topadi va ovoz chiqarib aytadi.
              </p>
            </div>
            <p role="status" className="flex items-center gap-2 text-sm text-pine-100">
              <span className={`size-2 rounded-full ${dot}`} aria-hidden />
              {statusText}
            </p>
          </div>

          <div role="tablist" aria-label="Boʻlimlar" onKeyDown={onKeyDown} className="mt-6 flex gap-1 overflow-x-auto">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={active === id}
                aria-controls={`panel-${id}`}
                tabIndex={active === id ? 0 : -1}
                onClick={() => setActive(id)}
                className={`flex shrink-0 items-center gap-2 rounded-t-xl px-4 py-3 text-sm font-medium outline-offset-[-3px] transition-colors ${
                  active === id ? 'bg-stone-50 text-stone-900' : 'text-pine-100 hover:bg-pine-800'
                }`}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {health.stt_variant === 'base' && (
          <p className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            Serverda oʻqitilgan model topilmadi, asl whisper-small ishlayapti. Oʻzbekcha matn sifati past boʻladi.
          </p>
        )}
        {/* Panels stay mounted so results survive switching tabs. */}
        {TABS.map(({ id, view: View }) => (
          <div key={id} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={active !== id}>
            <View />
          </div>
        ))}
      </main>
    </>
  )
}
