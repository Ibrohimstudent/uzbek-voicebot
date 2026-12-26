import { useCallback, useEffect, useRef, useState } from 'react'

export const MAX_SECONDS = 30 // Whisper's window
const FORMATS = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']

function micError(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Mikrofonga ruxsat berilmadi. Brauzer sozlamalarida ruxsat bering va qayta urinib koʻring.'
    case 'NotFoundError':
      return 'Mikrofon topilmadi. Uni ulang yoki audio fayl yuklang.'
    case 'NotReadableError':
      return 'Mikrofon boshqa dastur tomonidan band.'
    default:
      return 'Ovoz yozishni boshlab boʻlmadi. Audio fayl yuklab koʻring.'
  }
}

/** Records the microphone; calls onDone(blob) after stop() or after MAX_SECONDS. */
export function useRecorder({ onDone, onError }) {
  const [status, setStatus] = useState('idle') // idle | starting | recording
  const [seconds, setSeconds] = useState(0)
  const [level, setLevel] = useState(0) // 0..1, for the meter
  const session = useRef(null)
  const mounted = useRef(true)
  const callbacks = useRef({ onDone, onError })
  useEffect(() => {
    callbacks.current = { onDone, onError }
  })

  const release = useCallback(() => {
    const current = session.current
    session.current = null
    if (!current) return
    clearInterval(current.timer)
    current.stream.getTracks().forEach((track) => track.stop())
    current.context?.close()
  }, [])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      release()
    }
  }, [release])

  const stop = useCallback(() => {
    const recorder = session.current?.recorder
    if (recorder?.state === 'recording') recorder.stop()
  }, [])

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      callbacks.current.onError('Brauzer ovoz yozishni qoʻllamaydi yoki sahifa HTTPS/localhost orqali ochilmagan.')
      return
    }
    // A reply still playing would leak into the recording.
    document.querySelectorAll('audio').forEach((audio) => audio.pause())
    setStatus('starting')
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      })
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      const mimeType = FORMATS.find((format) => MediaRecorder.isTypeSupported(format))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      const context = new AudioContext()
      const analyser = context.createAnalyser()
      analyser.fftSize = 512
      context.createMediaStreamSource(stream).connect(analyser)
      const samples = new Float32Array(analyser.fftSize)

      const chunks = []
      recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data)
      recorder.onstop = () => {
        const wasActive = session.current?.recorder === recorder
        release()
        if (!wasActive || !mounted.current) return
        setStatus('idle')
        const blob = new Blob(chunks, { type: recorder.mimeType })
        if (blob.size) callbacks.current.onDone(blob)
        else callbacks.current.onError('Ovoz yozilmadi. Qayta urinib koʻring.')
      }

      const startedAt = performance.now()
      const timer = setInterval(() => {
        const elapsed = (performance.now() - startedAt) / 1000
        setSeconds(Math.min(elapsed, MAX_SECONDS))
        analyser.getFloatTimeDomainData(samples)
        const rms = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length)
        setLevel(Math.min(1, rms * 6))
        if (elapsed >= MAX_SECONDS && recorder.state === 'recording') recorder.stop()
      }, 80)

      session.current = { recorder, stream, context, timer }
      setSeconds(0)
      setLevel(0)
      recorder.start()
      setStatus('recording')
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop())
      release()
      if (!mounted.current) return
      setStatus('idle')
      callbacks.current.onError(micError(error))
    }
  }, [release])

  return { status, seconds, level, start, stop }
}
