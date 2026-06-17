import { create } from 'zustand'
import type {
  AccountInfo,
  ConnectionHealth,
  DerivApiConfig,
  RecorderState,
  Tick,
  TickRecord,
} from '../types'
import { RECORDER_MARKETS } from '../recorder/tickRecorder'
import { createEmptyMatrix, updateMatrix } from '../recorder/summaryAnalyzer'

interface StoreState {
  accountInfo: AccountInfo
  setAccountInfo: (info: Partial<AccountInfo>) => void
  connectionHealth: ConnectionHealth
  setConnectionHealth: (partial: Partial<ConnectionHealth>) => void
  markMessageReceived: () => void
  markTickReceived: () => void

  derivConfig: DerivApiConfig | null
  setDerivConfig: (config: DerivApiConfig) => void

  ticks: Tick[]
  addTick: (tick: Tick) => void
  liveTick: Tick | null
  setLiveTick: (tick: Tick | null) => void
  currentMarket: string
  setCurrentMarket: (market: string) => void

  recorder: RecorderState
  setRecorderStatus: (status: RecorderState['status'], errorMessage?: string | null) => void
  setRecorderServerTime: (epoch: number, serverDate: string, serverTime: string) => void
  setRecorderLastTick: (tick: Tick) => void
  toggleRecorderMarket: (symbol: string) => void
  setAllRecorderMarkets: (enabled: boolean) => void
  startScan: () => string
  stopScan: () => void
  resetRecords: () => void
  resetMarketRecords: (market: string) => void
  addRecord: (record: TickRecord) => boolean

  showWelcomeScreen: boolean
  setShowWelcomeScreen: (show: boolean) => void
  reset: () => void
}

const initialAccountInfo: AccountInfo = {
  balance: 0,
  currency: 'USD',
  accountType: 'DEMO',
  loginStatus: 'disconnected',
  websocketStatus: 'disconnected',
  loginId: '',
}

const initialConnectionHealth: ConnectionHealth = {
  websocketStatus: 'disconnected',
  lastMessageTime: null,
  lastTickTime: null,
  reconnectCount: 0,
  isStale: false,
  staleReason: null,
}

const createSessionId = () => `scan-${Date.now()}`

const createInitialPerMarketMatrix = () =>
  RECORDER_MARKETS.reduce<Record<string, number[][]>>((matrices, market) => {
    matrices[market] = createEmptyMatrix()
    return matrices
  }, {})

const createInitialRecordsPerMarket = () =>
  RECORDER_MARKETS.reduce<Record<string, number>>((counts, market) => {
    counts[market] = 0
    return counts
  }, {})

const createInitialRecorderState = (): RecorderState => ({
  status: 'DISCONNECTED',
  scanning: false,
  selectedMarkets: [...RECORDER_MARKETS],
  scanSessionId: null,
  records: [],
  recordKeys: {},
  nextSequence: 1,
  totalRecords: 0,
  recordsPerMarket: createInitialRecordsPerMarket(),
  overallMatrix: createEmptyMatrix(),
  perMarketMatrix: createInitialPerMarketMatrix(),
  serverDate: '--',
  serverTime: '--:--:--',
  serverEpoch: null,
  lastRecord: null,
  lastReceivedMarket: null,
  lastQuote: null,
  lastTickDigit: null,
  lastSecond: null,
  lastSecondLastDigit: null,
  errorMessage: null,
})

const rebuildRecorderAfterFilter = (state: RecorderState, records: TickRecord[]): RecorderState => {
  const rebuilt = createInitialRecorderState()
  const recordKeys: Record<string, true> = {}
  let overallMatrix = createEmptyMatrix()
  const perMarketMatrix = createInitialPerMarketMatrix()
  const recordsPerMarket = createInitialRecordsPerMarket()

  for (const record of records) {
    const key = `${record.market}|${record.epoch}|${record.quote}`
    recordKeys[key] = true
    overallMatrix = updateMatrix(overallMatrix, record.second_last_digit, record.tick_last_digit)
    perMarketMatrix[record.market] = updateMatrix(
      perMarketMatrix[record.market] ?? createEmptyMatrix(),
      record.second_last_digit,
      record.tick_last_digit
    )
    recordsPerMarket[record.market] = (recordsPerMarket[record.market] ?? 0) + 1
  }

  return {
    ...state,
    records,
    recordKeys,
    totalRecords: records.length,
    recordsPerMarket,
    overallMatrix,
    perMarketMatrix,
    lastRecord: records[0] ?? null,
  }
}

export const useStore = create<StoreState>((set, get) => ({
  accountInfo: initialAccountInfo,
  setAccountInfo: (info) => set((state) => ({ accountInfo: { ...state.accountInfo, ...info } })),
  connectionHealth: initialConnectionHealth,
  setConnectionHealth: (partial) => set((state) => ({ connectionHealth: { ...state.connectionHealth, ...partial } })),
  markMessageReceived: () =>
    set((state) => ({
      connectionHealth: { ...state.connectionHealth, lastMessageTime: Date.now() },
    })),
  markTickReceived: () =>
    set((state) => ({
      connectionHealth: {
        ...state.connectionHealth,
        lastTickTime: Date.now(),
        isStale: false,
        staleReason: null,
      },
    })),

  derivConfig: null,
  setDerivConfig: (config) => set({ derivConfig: config }),

  ticks: [],
  addTick: (tick) =>
    set((state) => ({
      ticks: tick.symbol === state.currentMarket ? [tick, ...state.ticks].slice(0, 100) : state.ticks,
    })),
  liveTick: null,
  setLiveTick: (tick) => set({ liveTick: tick }),
  currentMarket: '1HZ100V',
  setCurrentMarket: (market) => set({ currentMarket: market, ticks: [], liveTick: null }),

  recorder: createInitialRecorderState(),
  setRecorderStatus: (status, errorMessage = null) =>
    set((state) => ({
      recorder: {
        ...state.recorder,
        status,
        errorMessage,
      },
    })),
  setRecorderServerTime: (epoch, serverDate, serverTime) =>
    set((state) => ({
      recorder: {
        ...state.recorder,
        serverEpoch: epoch,
        serverDate,
        serverTime,
      },
    })),
  setRecorderLastTick: (tick) =>
    set((state) => ({
      recorder: {
        ...state.recorder,
        lastReceivedMarket: tick.symbol,
        lastQuote: tick.price,
        lastTickDigit: tick.lastDigit,
      },
    })),
  toggleRecorderMarket: (symbol) =>
    set((state) => {
      const selectedMarkets = state.recorder.selectedMarkets.includes(symbol)
        ? state.recorder.selectedMarkets.filter((market) => market !== symbol)
        : [...state.recorder.selectedMarkets, symbol]

      return {
        recorder: {
          ...state.recorder,
          selectedMarkets,
        },
      }
    }),
  setAllRecorderMarkets: (enabled) =>
    set((state) => ({
      recorder: {
        ...state.recorder,
        selectedMarkets: enabled ? [...RECORDER_MARKETS] : [],
      },
    })),
  startScan: () => {
    const scanSessionId = createSessionId()
    set((state) => ({
      recorder: {
        ...state.recorder,
        status: 'SCANNING',
        scanning: true,
        scanSessionId,
        records: [],
        recordKeys: {},
        nextSequence: 1,
        totalRecords: 0,
        recordsPerMarket: createInitialRecordsPerMarket(),
        overallMatrix: createEmptyMatrix(),
        perMarketMatrix: createInitialPerMarketMatrix(),
        lastRecord: null,
        errorMessage: null,
      },
    }))
    return scanSessionId
  },
  stopScan: () =>
    set((state) => ({
      recorder: {
        ...state.recorder,
        status: 'STOPPED',
        scanning: false,
      },
    })),
  resetRecords: () =>
    set((state) => ({
      ticks: [],
      liveTick: null,
      recorder: {
        ...createInitialRecorderState(),
        status: state.connectionHealth.websocketStatus === 'connected' ? 'CONNECTED' : 'DISCONNECTED',
        selectedMarkets: state.recorder.selectedMarkets,
        serverDate: state.recorder.serverDate,
        serverTime: state.recorder.serverTime,
        serverEpoch: state.recorder.serverEpoch,
      },
    })),
  resetMarketRecords: (market) =>
    set((state) => {
      const records = state.recorder.records.filter((record) => record.market !== market)
      return {
        ticks: market === state.currentMarket ? [] : state.ticks,
        liveTick: market === state.currentMarket ? null : state.liveTick,
        recorder: rebuildRecorderAfterFilter(state.recorder, records),
      }
    }),
  addRecord: (record) => {
    const key = `${record.market}|${record.epoch}|${record.quote}`
    if (get().recorder.recordKeys[key]) return false

    set((state) => {
      const perMarketMatrix = {
        ...state.recorder.perMarketMatrix,
        [record.market]: updateMatrix(
          state.recorder.perMarketMatrix[record.market] ?? createEmptyMatrix(),
          record.second_last_digit,
          record.tick_last_digit
        ),
      }
      return {
        recorder: {
          ...state.recorder,
          records: [record, ...state.recorder.records],
          recordKeys: { ...state.recorder.recordKeys, [key]: true },
          nextSequence: state.recorder.nextSequence + 1,
          totalRecords: state.recorder.totalRecords + 1,
          recordsPerMarket: {
            ...state.recorder.recordsPerMarket,
            [record.market]: (state.recorder.recordsPerMarket[record.market] ?? 0) + 1,
          },
          overallMatrix: updateMatrix(
            state.recorder.overallMatrix,
            record.second_last_digit,
            record.tick_last_digit
          ),
          perMarketMatrix,
          lastRecord: record,
          lastReceivedMarket: record.market,
          lastQuote: record.quote,
          lastTickDigit: record.tick_last_digit,
          lastSecond: record.second,
          lastSecondLastDigit: record.second_last_digit,
        },
      }
    })
    return true
  },

  showWelcomeScreen: true,
  setShowWelcomeScreen: (show) => set({ showWelcomeScreen: show }),
  reset: () =>
    set({
      accountInfo: initialAccountInfo,
      connectionHealth: initialConnectionHealth,
      derivConfig: null,
      ticks: [],
      liveTick: null,
      currentMarket: '1HZ100V',
      recorder: createInitialRecorderState(),
      showWelcomeScreen: true,
    }),
}))
