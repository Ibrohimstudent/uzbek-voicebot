import { AudioLines, Database, MessageSquareText, Volume2 } from 'lucide-react'
import { base, hasMetrics, tuned } from '../lib/metrics.js'
import { Panel } from './ui.jsx'

const STACK = [
  {
    icon: AudioLines,
    role: 'Nutqni tanish (STT)',
    model: 'openai/whisper-small + LoRA',
    facts: [
      ['LoRA', 'r=32, alpha=64, dropout=0.05'],
      ['Qatlamlar', 'q_proj, v_proj'],
      ['Kirish', '16 kHz mono, 30 s gacha'],
    ],
  },
  {
    icon: Database,
    role: 'Oʻquv maʼlumotlari',
    model: 'DavronSherbaev/uzbekvoice-filtered',
    facts: [
      ['Namunalar', '4 000 ta, 3 epoxa'],
      ['Sinov', '300 ta alohida yozuv'],
      ['Matn', 'uztextnorm 0.6.0'],
    ],
  },
  {
    icon: MessageSquareText,
    role: 'Javob topish (FAQ)',
    model: 'TF-IDF, harf n-grammalari (2–4)',
    facts: [
      ['Baza', '50 ta bank savol-javobi'],
      ['Usul', 'kosinus oʻxshashligi'],
      ['Chegara', '0.25, CPU'],
    ],
  },
  {
    icon: Volume2,
    role: 'Nutq sintezi (TTS)',
    model: 'facebook/mms-tts-uzb-script_cyrillic',
    facts: [
      ['Yozuv', 'lotin → kirill'],
      ['Pauzalar', '0.35 s gap, 0.15 s ibora'],
      ['Litsenziya', 'CC-BY-NC 4.0'],
    ],
  },
]

function Cell({ value, strong }) {
  return (
    <td className={`px-4 py-3 text-right font-mono tabular-nums ${strong ? 'font-semibold' : ''}`}>
      {Number.isFinite(value) ? `${value.toFixed(2)}%` : <span className="text-stone-400">kiritilmagan</span>}
    </td>
  )
}

function MetricRow({ name, meaning, before, after }) {
  const ready = Number.isFinite(before) && Number.isFinite(after)
  const change = after - before
  return (
    <tr className="border-t border-stone-200">
      <th scope="row" className="px-4 py-3 text-left font-semibold">
        {name}
        <span className="block text-xs font-normal text-stone-500">{meaning}</span>
      </th>
      <Cell value={before} />
      <Cell value={after} strong />
      <td className={`px-4 py-3 text-right font-mono tabular-nums ${ready && change < 0 ? 'text-pine-700' : ''}`}>
        {ready ? `${change > 0 ? '+' : ''}${change.toFixed(2)}` : <span className="text-stone-400">—</span>}
      </td>
    </tr>
  )
}

export default function Architecture() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {STACK.map(({ icon: Icon, role, model, facts }) => (
          <Panel key={role} className="flex flex-col gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-pine-700">
              <Icon className="size-4.5" aria-hidden />
              {role}
            </div>
            <p className="font-mono text-sm font-semibold break-words">{model}</p>
            <dl className="space-y-1.5 border-t border-stone-200 pt-3 text-sm">
              {facts.map(([term, value]) => (
                <div key={term} className="flex justify-between gap-3">
                  <dt className="text-stone-500">{term}</dt>
                  <dd className="text-right">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        ))}
      </div>

      <Panel className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Asl va oʻqitilgan model</h2>
          <p className="mt-1 text-sm text-stone-600">
            300 ta sinov yozuvida, normallashtirilgan matn boʻyicha. Qiymat qancha past boʻlsa, shuncha yaxshi.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-xl text-sm">
            <thead>
              <tr className="text-stone-600">
                <th scope="col" className="px-4 py-2 text-left font-medium">Koʻrsatkich</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">whisper-small (asl)</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">whisper-small + LoRA</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Farq, foiz punkt</th>
              </tr>
            </thead>
            <tbody>
              <MetricRow name="WER" meaning="Soʻz xatolari ulushi" before={base.wer} after={tuned.wer} />
              <MetricRow name="CER" meaning="Belgi xatolari ulushi" before={base.cer} after={tuned.cer} />
            </tbody>
          </table>
        </div>
        {!hasMetrics && (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Natijalar hali kiritilmagan. Kaggle’dagi <code className="font-mono">stt_metrics.csv</code> faylini{' '}
            <code className="font-mono">frontend/src/data/stt_metrics.csv</code> oʻrniga qoʻying.
          </p>
        )}
      </Panel>
    </div>
  )
}
