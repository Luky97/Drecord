export type AccountMode = 'DEMO' | 'REAL'

export interface SupportedMarket {
  name: string
  symbol: string
}

export interface Tick {
  id: number
  price: string
  lastDigit: number
  timestamp: Date
  epochTime: number
  symbol: string
}

export interface AccountInfo {
  balance: number | string | null | undefined
  currency: string
  accountType: AccountMode
  loginId?: string
  loginStatus: 'connected' | 'disconnected' | 'connecting'
  websocketStatus: 'connected' | 'disconnected' | 'error'
}

export interface DerivApiConfig {
  appId: string
  apiToken?: string
}

export interface ConnectionHealth {
  websocketStatus: 'connecting' | 'connected' | 'disconnected' | 'reconnecting' | 'error'
  lastMessageTime: number | null
  lastTickTime: number | null
  reconnectCount: number
  isStale: boolean
  staleReason: string | null
}

export type RecorderStatus = 'DISCONNECTED' | 'CONNECTED' | 'SCANNING' | 'STOPPED' | 'RECONNECTING' | 'ERROR'

export type DigitMatrix = number[][]

export interface TickRecord {
  record_id: string
  market: string
  epoch: number
  server_date: string
  server_time_full: string
  hour: number
  minute: number
  second: number
  second_last_digit: number
  quote: string
  tick_last_digit: number
  scan_session_id: string
  recorded_sequence_number: number
  recorded_at_local_time: string
}

export interface PercentageCell {
  tick_last_digit: number
  count: number
  percentage: number
}

export interface PercentageRow {
  second_last_digit: number
  percentages: PercentageCell[]
}

export interface HourSummaryRow {
  market: string
  hour: number
  second_last_digit: number
  tick_last_digit: number
  count: number
}

export interface MinuteSecondSummaryRow {
  market: string
  hour: number
  minute: number
  second: number
  second_last_digit: number
  tick_last_digit: number
  count: number
}

export interface RecorderState {
  status: RecorderStatus
  scanning: boolean
  selectedMarkets: string[]
  scanSessionId: string | null
  records: TickRecord[]
  recordKeys: Record<string, true>
  nextSequence: number
  totalRecords: number
  recordsPerMarket: Record<string, number>
  overallMatrix: DigitMatrix
  perMarketMatrix: Record<string, DigitMatrix>
  serverDate: string
  serverTime: string
  serverEpoch: number | null
  lastRecord: TickRecord | null
  lastReceivedMarket: string | null
  lastQuote: string | null
  lastTickDigit: number | null
  lastSecond: number | null
  lastSecondLastDigit: number | null
  errorMessage: string | null
}
