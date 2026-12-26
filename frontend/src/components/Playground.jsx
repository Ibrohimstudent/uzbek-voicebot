import { Volume2 } from 'lucide-react'
import { useState } from 'react'
import { speechToText, textToSpeech } from '../lib/api.js'
import AudioInput from './AudioInput.jsx'
import { AudioPlayer, ErrorNote, Latency, Loading, Panel, PrimaryButton } from './ui.jsx'

const MAX_CHARS = 1000 // same as MAX_TTS_CHARS in the backend

function useTask(action) {
  const [state, setState] = useState({ busy: false, error: null, result: null })
  return {
    ...state,
    setError: (error) => setState((previous) => ({ ...previous, error })),
    async run(input) {
      setState({ busy: true, error: null, result: null })
      try {
        const result = await action(input)
        setState({ busy: false, error: null, result })
      } catch (problem) {
        setState({ busy: false, error: problem.message, result: null })
      }
    },
  }
}

function SttTester() {
  const { busy, error, result, setError, run } = useTask(async (blob) => ({
    ...(await speechToText(blob)),
    blob,
  }))
  return (
    <Panel className="space-y-5">
      <h2 className="text-lg font-semibold">Nutqdan matnga (STT)</h2>
      <AudioInput onAudio={run} onError={setError} busy={busy} />
      <ErrorNote message={error} onClose={() => setError(null)} />
      {busy && <Loading>Nutq matnga oʻgirilmoqda…</Loading>}
      {result && (
        <div className="space-y-3">
          <p className="text-lg leading-relaxed">
            {result.transcript || <span className="text-stone-500">Nutq aniqlanmadi</span>}
          </p>
          <AudioPlayer blob={result.blob} label="Yuborilgan audio" />
          <Latency items={[['STT', result.stt_time_s]]} />
        </div>
      )}
    </Panel>
  )
}

function TtsTester() {
  const [text, setText] = useState('Assalomu alaykum! Arizangiz 15 mart kuni soat 14:30 da koʻrib chiqiladi.')
  const { busy, error, result, setError, run } = useTask(textToSpeech)
  return (
    <Panel className="space-y-5">
      <h2 className="text-lg font-semibold">Matndan nutqqa (TTS)</h2>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault()
          run(text.trim())
        }}
      >
        <label htmlFor="tts-text" className="block text-sm text-stone-600">
          Lotin yoki kirill yozuvidagi oʻzbekcha matn
        </label>
        <textarea
          id="tts-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_CHARS}
          rows={6}
          className="w-full resize-y rounded-xl border border-stone-300 px-4 py-3 leading-relaxed"
        />
        <div className="flex items-center justify-between">
          <span className="text-xs tabular-nums text-stone-500">
            {text.length} / {MAX_CHARS}
          </span>
          <PrimaryButton type="submit" disabled={busy || !text.trim()}>
            <Volume2 className="size-4" aria-hidden />
            Ovozga aylantirish
          </PrimaryButton>
        </div>
      </form>
      <ErrorNote message={error} onClose={() => setError(null)} />
      {busy && <Loading>Ovoz tayyorlanmoqda…</Loading>}
      {result && (
        <div className="space-y-3">
          <AudioPlayer blob={result.blob} filename="nutq.wav" label="Sintez qilingan nutq" autoPlay />
          <Latency items={[['TTS', result.seconds]]} />
        </div>
      )}
    </Panel>
  )
}

export default function Playground() {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <SttTester />
      <TtsTester />
    </div>
  )
}
