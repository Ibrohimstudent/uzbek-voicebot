export const ACCEPT = '.wav,.mp3,.webm,.ogg,audio/wav,audio/mpeg,audio/webm,audio/ogg'
const MAX_MB = 25

/** Returns an error message in Uzbek, or null when the file can be sent. */
export function checkAudioFile(file) {
  if (!/\.(wav|mp3|webm|ogg)$/i.test(file.name)) {
    return 'Bu fayl turi mos emas. WAV, MP3, WebM yoki OGG fayl tanlang.'
  }
  if (file.size === 0) return 'Fayl boʻsh.'
  if (file.size > MAX_MB * 1024 * 1024) return `Fayl ${MAX_MB} MB dan katta boʻlmasligi kerak.`
  return null
}
