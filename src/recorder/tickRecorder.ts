import type { TickRecord } from '../types'
import { extractLastDigit } from './digitUtils'
import { epochToServerTimeParts, formatLocalDebugTime } from './timeUtils'

export interface DerivTickData {
  symbol?: string
  quote?: unknown
  display_value?: unknown
  epoch?: unknown
  pip_size?: unknown
}

export const RECORDER_MARKETS = ['1HZ10V', '1HZ25V', '1HZ50V', '1HZ75V', '1HZ100V'] as const

export const getQuoteText = (tickData: DerivTickData): string => {
  if (typeof tickData.display_value === 'string') return tickData.display_value

  const pipSize = typeof tickData.pip_size === 'number' ? tickData.pip_size : 2
  const numericQuote = Number(tickData.quote)
  if (Number.isFinite(numericQuote)) return numericQuote.toFixed(pipSize)

  return String(tickData.quote ?? '')
}

export const createTickRecord = (
  tickData: DerivTickData,
  scanSessionId: string,
  sequence: number
): TickRecord | null => {
  const market = String(tickData.symbol ?? '')
  const epoch = Number(tickData.epoch)
  const quote = getQuoteText(tickData)
  const tickLastDigit = extractLastDigit(quote)
  const timeParts = epochToServerTimeParts(epoch)

  if (!market || !timeParts || tickLastDigit === null || tickLastDigit === undefined) return null

  return {
    record_id: `${scanSessionId}-${sequence}`,
    market,
    epoch,
    server_date: timeParts.server_date,
    server_time_full: timeParts.server_time_full,
    hour: timeParts.hour,
    minute: timeParts.minute,
    second: timeParts.second,
    second_last_digit: timeParts.second_last_digit,
    quote,
    tick_last_digit: tickLastDigit,
    scan_session_id: scanSessionId,
    recorded_sequence_number: sequence,
    recorded_at_local_time: formatLocalDebugTime(),
  }
}
