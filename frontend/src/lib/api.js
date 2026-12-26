export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '')

async function request(path, options) {
  let response
  try {
    response = await fetch(API_URL + path, options)
  } catch {
    throw new Error(`Serverga ulanib boʻlmadi (${API_URL}). Backend ishga tushganini tekshiring.`)
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    // Our own errors carry an Uzbek string; FastAPI validation errors carry a list.
    if (typeof body?.detail === 'string' && response.status < 500) throw new Error(body.detail)
    if (response.status === 422) throw new Error('Soʻrov notoʻgʻri: matn yoki faylni tekshiring.')
    throw new Error(`Serverda xatolik yuz berdi (${response.status}). Birozdan soʻng urinib koʻring.`)
  }
  return response
}

function audioForm(blob) {
  const extension = blob.type.includes('mp4') ? 'mp4' : blob.type.includes('ogg') ? 'ogg' : 'webm'
  const form = new FormData()
  form.append('file', blob, blob.name || `recording.${extension}`)
  return form
}

export const getHealth = async (signal) => (await request('/health', { signal })).json()

export const processCall = async (blob) =>
  (await request('/api/process', { method: 'POST', body: audioForm(blob) })).json()

export const askText = async (text) =>
  (
    await request('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
  ).json()

export const speechToText = async (blob) =>
  (await request('/api/stt', { method: 'POST', body: audioForm(blob) })).json()

export async function textToSpeech(text) {
  const response = await request('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  })
  return { blob: await response.blob(), seconds: Number(response.headers.get('X-TTS-Time-S')) }
}

export function base64ToWav(base64) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
  return new Blob([bytes], { type: 'audio/wav' })
}
