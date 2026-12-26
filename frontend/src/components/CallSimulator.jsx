import { ArrowUp, CreditCard, FileText, Headset, KeyRound, Landmark, Mic, Paperclip, RotateCcw, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MAX_SECONDS, useRecorder } from '../hooks/useRecorder.js'
import { askText, base64ToWav, processCall } from '../lib/api.js'
import { ACCEPT, checkAudioFile } from '../lib/audioFile.js'
import { AudioPlayer, ErrorNote, Latency, Loading } from './ui.jsx'

const EXAMPLES = [
  [CreditCard, 'Kartam yoʻqolib qoldi, nima qilishim kerak?'],
  [FileText, 'Kredit olish uchun qanday hujjatlar kerak?'],
  [KeyRound, 'Karta PIN-kodini unutib qoʻydim, nima qilay?'],
  [Landmark, 'Bank filiallari qaysi vaqtgacha ishlaydi?'],
]

function MicButton({ recording, level, large, ...props }) {
  return (
    <button
      type="button"
      aria-label={recording ? 'Yozishni toʻxtatish' : 'Yozishni boshlash'}
      style={recording ? { boxShadow: `0 0 0 ${4 + level * 18}px rgb(220 38 38 / 0.18)` } : undefined}
      className={`grid shrink-0 place-items-center rounded-full text-white transition-[background-color,box-shadow] duration-100 disabled:cursor-not-allowed disabled:bg-stone-300 ${
        large ? 'size-28' : 'size-12'
      } ${recording ? 'bg-red-600 hover:bg-red-700' : 'bg-pine-700 hover:bg-pine-800'}`}
      {...props}
    >
      {recording ? (
        <Square className={`fill-current ${large ? 'size-9' : 'size-4.5'}`} />
      ) : (
        <Mic className={large ? 'size-11' : 'size-5.5'} />
      )}
    </button>
  )
}

function Turn({ turn, latest }) {
  const { audio, call } = turn
  return (
    <li className="space-y-4">
      <div className="ml-auto w-fit max-w-[85%] space-y-2 rounded-2xl rounded-br-md bg-pine-700 px-4 py-3 text-white">
        <p className="text-base leading-relaxed break-words">
          {turn.text ?? call?.transcript ?? 'Ovozli savol'}
          {call && !call.transcript && 'Nutq aniqlanmadi'}
        </p>
        {audio && <AudioPlayer blob={audio} label="Sizning savolingiz" />}
      </div>
      {call ? (
        <div className="flex gap-3">
          <span className="mt-1 hidden size-9 shrink-0 place-items-center rounded-full bg-pine-100 text-pine-700 sm:grid">
            <Headset className="size-4.5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1 space-y-3 rounded-2xl rounded-bl-md border border-stone-200 bg-white px-4 py-4 sm:max-w-[88%]">
            <p className="text-base leading-relaxed">{call.reply}</p>
            <AudioPlayer blob={call.audio} filename="javob.wav" label="Bot javobi" autoPlay={latest} />
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-lg px-2.5 py-1.5 font-mono text-xs font-semibold ${
                  call.intent === 'fallback' ? 'bg-amber-100 text-amber-900' : 'bg-pine-100 text-pine-900'
                }`}
              >
                {call.intent} · {call.score.toFixed(2)}
              </span>
              <Latency
                items={[
                  ['STT', call.stt_time_s],
                  ['FAQ', call.faq_time_s],
                  ['TTS', call.tts_time_s],
                ].filter(([, seconds]) => seconds != null)}
              />
            </div>
          </div>
        </div>
      ) : (
        <Loading>Javob tayyorlanmoqda, bir necha soniya kuting…</Loading>
      )}
    </li>
  )
}

export default function CallSimulator() {
  const [turns, setTurns] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [draft, setDraft] = useState('')
  const file = useRef(null)
  const end = useRef(null)
  const { status, seconds, level, start, stop } = useRecorder({
    onDone: (blob) => send({ audio: blob }),
    onError: setError,
  })
  const recording = status === 'recording'
  const locked = busy || status !== 'idle'
  const empty = turns.length === 0

  useEffect(() => {
    if (turns.length) end.current.scrollIntoView({ block: 'end' })
  }, [turns])

  async function send({ audio, text }) {
    const id = crypto.randomUUID()
    setBusy(true)
    setError(null)
    setTurns((all) => [...all, { id, audio, text }])
    try {
      const call = audio ? await processCall(audio) : await askText(text)
      const reply = { ...call, audio: base64ToWav(call.audio_base64) }
      setTurns((all) => all.map((turn) => (turn.id === id ? { ...turn, call: reply } : turn)))
    } catch (problem) {
      setTurns((all) => all.filter((turn) => turn.id !== id))
      if (text) setDraft(text) // nothing typed is lost
      setError(problem.message)
    } finally {
      setBusy(false)
    }
  }

  function toggleMic() {
    if (recording) return stop()
    setError(null)
    start()
  }

  function pick(event) {
    const chosen = event.target.files[0]
    event.target.value = ''
    if (!chosen) return
    const problem = checkAudioFile(chosen)
    if (problem) setError(problem)
    else send({ audio: chosen })
  }

  const mic = { recording, level, onClick: toggleMic, disabled: busy || status === 'starting' }
  const timer = `Tinglayapman… ${seconds.toFixed(0)} / ${MAX_SECONDS} s`

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {empty ? (
        <div className="flex flex-col items-center pt-4 text-center sm:pt-8">
          <MicButton large {...mic} />
          <h2 className="mt-6 text-2xl font-semibold tracking-tight" aria-live="polite">
            {recording ? 'Gapiring, tinglayapman' : 'Savolingizni ayting'}
          </h2>
          <p className="mt-2 text-stone-600">
            {recording
              ? `Tugatgach, qizil tugmani bosing. ${seconds.toFixed(0)} / ${MAX_SECONDS} s`
              : status === 'starting'
                ? 'Brauzerda mikrofonga ruxsat bering'
                : 'Mikrofonni bosing yoki tayyor savollardan birini tanlang'}
          </p>
          <ul className="mt-8 grid w-full gap-3 text-left sm:grid-cols-2">
            {EXAMPLES.map(([Icon, text]) => (
              <li key={text}>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => send({ text })}
                  className="flex h-full w-full items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 text-left transition-colors hover:border-pine-600 hover:bg-pine-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Icon className="size-5 shrink-0 text-pine-700" aria-hidden />
                  {text}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={locked}
              onClick={() => setTurns([])}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-stone-600 hover:bg-stone-200 disabled:opacity-50"
            >
              <RotateCcw className="size-4" aria-hidden />
              Yangi suhbat
            </button>
          </div>
          <ol className="space-y-8" aria-live="polite">
            {turns.map((turn, index) => (
              <Turn key={turn.id} turn={turn} latest={index === turns.length - 1} />
            ))}
          </ol>
        </>
      )}

      <div className="sticky bottom-0 space-y-3 bg-stone-50 pt-2 pb-4">
        <ErrorNote message={error} onClose={() => setError(null)} />
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const text = draft.trim()
            if (!text || locked) return
            setDraft('')
            send({ text })
          }}
          className="flex items-center gap-2 rounded-full border border-stone-300 bg-white p-2 focus-within:border-pine-600"
        >
          <button
            type="button"
            disabled={locked}
            onClick={() => file.current.click()}
            aria-label="Audio fayl yuklash"
            title="Audio fayl yuklash (WAV, MP3, WebM, OGG)"
            className="grid size-11 shrink-0 place-items-center rounded-full text-stone-600 hover:bg-stone-100 disabled:opacity-50"
          >
            <Paperclip className="size-5" />
          </button>
          <input
            value={recording ? timer : draft}
            readOnly={recording}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={300}
            aria-label="Savol matni"
            placeholder="Yoki savolni yozing…"
            className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-stone-500"
          />
          {draft.trim() && !recording ? (
            <button
              type="submit"
              disabled={locked}
              aria-label="Yuborish"
              className="grid size-12 shrink-0 place-items-center rounded-full bg-pine-700 text-white hover:bg-pine-800 disabled:bg-stone-300"
            >
              <ArrowUp className="size-5.5" />
            </button>
          ) : (
            !empty && <MicButton {...mic} />
          )}
        </form>
        <input ref={file} type="file" accept={ACCEPT} hidden onChange={pick} />
      </div>
      <div ref={end} />
    </div>
  )
}
