import { Mic, Square, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { MAX_SECONDS, useRecorder } from '../hooks/useRecorder.js'
import { ACCEPT, checkAudioFile } from '../lib/audioFile.js'

const BARS = [0.45, 0.75, 1, 0.65, 0.9, 1, 0.7, 0.4]

/** Microphone button plus file upload. Calls onAudio(blob) or onError(message). */
export default function AudioInput({ onAudio, onError, busy }) {
  const input = useRef(null)
  const [dragging, setDragging] = useState(false)
  const { status, seconds, level, start, stop } = useRecorder({ onDone: onAudio, onError })
  const recording = status === 'recording'
  const locked = busy || status !== 'idle'

  function pick(file) {
    if (!file) return
    const problem = checkAudioFile(file)
    if (problem) onError(problem)
    else onAudio(file)
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        if (!locked) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        if (!locked) pick(event.dataTransfer.files[0])
      }}
      className={`flex flex-col items-center gap-4 rounded-xl border border-dashed px-4 py-8 text-center transition-colors ${
        dragging ? 'border-pine-600 bg-pine-50' : 'border-stone-300'
      }`}
    >
      <button
        type="button"
        onClick={() => {
          if (recording) return stop()
          onError(null)
          start()
        }}
        disabled={busy || status === 'starting'}
        aria-label={recording ? 'Yozishni toʻxtatish' : 'Yozishni boshlash'}
        className={`grid size-20 place-items-center rounded-full text-white transition-colors disabled:cursor-not-allowed disabled:bg-stone-300 ${
          recording ? 'bg-red-600 hover:bg-red-700' : 'bg-pine-700 hover:bg-pine-800'
        }`}
      >
        {recording ? <Square className="size-7 fill-current" /> : <Mic className="size-8" />}
      </button>

      <div className="flex h-10 flex-col items-center justify-center">
        {recording ? (
          <div className="flex items-center gap-3">
            <span className="flex h-8 items-center gap-1" aria-hidden>
              {BARS.map((weight, index) => (
                <span
                  key={index}
                  className="w-1 rounded-full bg-red-500 transition-[height] duration-75"
                  style={{ height: `${4 + level * weight * 28}px` }}
                />
              ))}
            </span>
            <span className="font-mono text-sm tabular-nums">
              {seconds.toFixed(0)} / {MAX_SECONDS} s
            </span>
          </div>
        ) : (
          <p className="text-sm text-stone-600">
            {status === 'starting' ? 'Mikrofonga ruxsat kutilmoqda…' : 'Tugmani bosing va savolingizni ayting'}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => input.current.click()}
        disabled={locked}
        className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium hover:bg-stone-100 disabled:cursor-not-allowed disabled:text-stone-400"
      >
        <Upload className="size-4" aria-hidden />
        Audio fayl yuklash
      </button>
      <p className="text-xs text-stone-500">WAV, MP3, WebM yoki OGG, {MAX_SECONDS} soniyagacha</p>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(event) => {
          const file = event.target.files[0]
          event.target.value = '' // lets the same file be picked again
          pick(file)
        }}
      />
    </div>
  )
}
