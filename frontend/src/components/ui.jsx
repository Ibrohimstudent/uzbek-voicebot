import { CircleAlert, Download, LoaderCircle, X } from 'lucide-react'
import { useEffect, useState } from 'react'

export function Panel({ className = '', ...props }) {
  return <section className={`min-w-0 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 ${className}`} {...props} />
}

export function ErrorNote({ message, onClose }) {
  if (!message) return null
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p className="flex-1">{message}</p>
      <button type="button" onClick={onClose} aria-label="Yopish" className="rounded p-0.5 hover:bg-red-100">
        <X className="size-4" />
      </button>
    </div>
  )
}

export function Loading({ children }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-stone-600">
      <LoaderCircle className="size-4 animate-spin text-pine-600" aria-hidden />
      {children}
    </p>
  )
}

export function PrimaryButton({ className = '', ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-pine-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-pine-800 disabled:cursor-not-allowed disabled:bg-stone-300 ${className}`}
      {...props}
    />
  )
}

// Only one recording plays at a time.
function pauseOthers(event) {
  document.querySelectorAll('audio').forEach((audio) => audio !== event.currentTarget && audio.pause())
}

export function AudioPlayer({ blob, filename, autoPlay = false, label }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  if (!url) return null
  return (
    <div className="flex flex-wrap items-center gap-3">
      <audio controls onPlay={pauseOthers} autoPlay={autoPlay} src={url} aria-label={label} className="h-10 min-w-0 flex-1 basis-56" />
      {filename && (
        <a
          href={url}
          download={filename}
          className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-medium hover:bg-stone-100"
        >
          <Download className="size-4" aria-hidden />
          .wav yuklab olish
        </a>
      )}
    </div>
  )
}

export function Latency({ items }) {
  return (
    <dl className="flex flex-wrap gap-2 font-mono text-xs">
      {items.map(([name, seconds]) => (
        <div key={name} className="flex gap-1.5 rounded-lg bg-stone-100 px-2.5 py-1.5">
          <dt className="text-stone-600">{name}</dt>
          <dd className="font-semibold tabular-nums">{seconds.toFixed(2)}s</dd>
        </div>
      ))}
    </dl>
  )
}
