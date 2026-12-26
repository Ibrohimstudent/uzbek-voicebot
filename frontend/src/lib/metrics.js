import csv from '../data/stt_metrics.csv?raw'

// stt_metrics.csv has the exact format written by notebook Cell 8 (results.to_csv), so the Kaggle
// file can replace it as is. An empty cell is shown as a placeholder.
const toNumber = (cell) => (cell?.trim() ? Number(cell) : null)

const rows = csv
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [name, wer, cer] = line.split(',')
    return { name, wer: toNumber(wer), cer: toNumber(cer) }
  })

export const base = rows.find((row) => row.name.includes('base')) ?? { wer: null, cer: null }
export const tuned = rows.find((row) => row.name.includes('LoRA')) ?? { wer: null, cer: null }
export const hasMetrics = [base.wer, base.cer, tuned.wer, tuned.cer].every(Number.isFinite)
