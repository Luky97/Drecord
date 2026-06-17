import type { SupportedMarket } from '../types'
import { RECORDER_MARKETS } from '../recorder/tickRecorder'

export const SUPPORTED_MARKETS: SupportedMarket[] = RECORDER_MARKETS.map((symbol) => ({
  name: `Volatility ${symbol.replace('1HZ', '').replace('V', '')} (1s) Index`,
  symbol,
}))
