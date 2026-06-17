import { useStore } from '@store/index'
import type { Tick } from '../types'
import { extractLastDigit } from '../recorder/digitUtils'
import { epochToServerTimeParts } from '../recorder/timeUtils'
import { RECORDER_MARKETS, createTickRecord, getQuoteText } from '../recorder/tickRecorder'

type MessageHandler = (data: any) => boolean | void

class DerivWebSocketClient {
  private ws: WebSocket | null = null
  private reqId = 1
  private appId: string
  private apiToken?: string
  private reconnectAttempts = 0
  private isConnecting = false
  private reconnectLock = false
  private manualDisconnect = false
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private watchdogTimer: ReturnType<typeof setInterval> | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private activeMarkets = new Set<string>()
  private messageHandlers = new Map<number, MessageHandler>()
  private lastErrorMessage = ''

  constructor(appId: string, apiToken?: string) {
    this.appId = appId
    this.apiToken = apiToken
  }

  getLastErrorMessage() {
    return this.lastErrorMessage
  }

  async connect(): Promise<boolean> {
    if (this.isConnecting) return false
    if (this.ws?.readyState === WebSocket.OPEN) return true

    this.lastErrorMessage = ''
    this.isConnecting = true
    this.manualDisconnect = false
    useStore.getState().setConnectionHealth({
      websocketStatus: this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting',
    })
    useStore.getState().setRecorderStatus(this.reconnectAttempts > 0 ? 'RECONNECTING' : 'DISCONNECTED')

    return new Promise((resolve) => {
      this.ws = new WebSocket(`wss://ws.derivws.com/websockets/v3?app_id=${this.appId}`)

      this.ws.onopen = async () => {
        this.reconnectAttempts = 0
        useStore.getState().setConnectionHealth({
          websocketStatus: 'connected',
          reconnectCount: 0,
          isStale: false,
          staleReason: null,
        })
        useStore.getState().setAccountInfo({
          websocketStatus: 'connected',
          loginStatus: this.apiToken ? 'connecting' : 'connected',
        })
        useStore.getState().setRecorderStatus(useStore.getState().recorder.scanning ? 'SCANNING' : 'CONNECTED')

        this.startHeartbeat()
        this.startWatchdog()

        if (this.apiToken) {
          const authorized = await this.authorize()
          if (!authorized) {
            this.lastErrorMessage ||= 'Authorization failed. Check your Deriv App ID and API token.'
            this.disconnect()
            this.isConnecting = false
            resolve(false)
            return
          }
        } else {
          useStore.getState().setAccountInfo({
            loginStatus: 'connected',
            websocketStatus: 'connected',
            loginId: '',
          })
        }

        this.isConnecting = false
        if (useStore.getState().recorder.scanning) this.subscribeSelectedMarkets()
        resolve(true)
      }

      this.ws.onmessage = (event) => {
        this.handleMessage(JSON.parse(event.data))
      }

      this.ws.onclose = () => {
        this.stopHeartbeat()
        this.stopWatchdog()
        this.isConnecting = false
        const store = useStore.getState()
        store.setAccountInfo({ websocketStatus: 'disconnected', loginStatus: 'disconnected' })
        store.setConnectionHealth({ websocketStatus: 'disconnected', staleReason: 'socket_closed' })

        if (this.manualDisconnect) {
          store.setRecorderStatus('DISCONNECTED')
          return
        }

        store.setRecorderStatus('RECONNECTING')
        this.attemptReconnect('socket_closed')
      }

      this.ws.onerror = () => {
        this.lastErrorMessage = 'WebSocket connection failed. Check your internet connection and Deriv App ID.'
        this.isConnecting = false
        useStore.getState().setAccountInfo({ websocketStatus: 'error', loginStatus: 'disconnected' })
        useStore.getState().setConnectionHealth({ websocketStatus: 'error', staleReason: 'socket_error' })
        useStore.getState().setRecorderStatus('ERROR', this.lastErrorMessage)
        resolve(false)
      }
    })
  }

  private authorize(): Promise<boolean> {
    return new Promise((resolve) => {
      this.send({ authorize: this.apiToken }, (data) => {
        if (data.error || !data.authorize) {
          this.lastErrorMessage = data.error?.message ?? 'Authorization failed'
          resolve(false)
          return
        }

        const auth = data.authorize
        useStore.getState().setAccountInfo({
          loginStatus: 'connected',
          websocketStatus: 'connected',
          balance: Number(auth.balance ?? 0),
          currency: auth.currency ?? 'USD',
          accountType: auth.loginid?.startsWith('CR') ? 'REAL' : 'DEMO',
          loginId: auth.loginid ?? '',
        })
        resolve(true)
      })
    })
  }

  startScan() {
    const store = useStore.getState()
    if (store.recorder.selectedMarkets.length === 0) {
      store.setRecorderStatus('ERROR', 'Select at least one 1HZ market before starting scan.')
      return
    }
    store.startScan()
    this.subscribeSelectedMarkets()
  }

  stopScan() {
    useStore.getState().stopScan()
  }

  subscribeSelectedMarkets() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return

    const selectedMarkets = useStore.getState().recorder.selectedMarkets
    const markets = selectedMarkets.filter((market) => RECORDER_MARKETS.includes(market as any))

    this.send({ forget_all: 'ticks' })
    this.activeMarkets.clear()

    for (const market of markets) {
      this.send({ ticks: market, subscribe: 1 })
      this.activeMarkets.add(market)
    }

    console.log('SERVER TIME DIGIT RECORDER MARKETS:', Array.from(this.activeMarkets))
  }

  private handleLiveTick(tickData: any) {
    const symbol = String(tickData.symbol ?? '')
    if (!symbol || !this.activeMarkets.has(symbol)) return

    const quoteText = getQuoteText(tickData)
    const lastDigit = extractLastDigit(quoteText)
    const epoch = Number(tickData.epoch)
    const timeParts = epochToServerTimeParts(epoch)
    if (lastDigit === null || lastDigit === undefined || !timeParts) return

    const store = useStore.getState()
    store.markTickReceived()
    store.setRecorderServerTime(epoch, timeParts.server_date, timeParts.server_time_full)

    const tick: Tick = {
      id: epoch,
      price: quoteText,
      lastDigit,
      timestamp: new Date(epoch * 1000),
      epochTime: epoch,
      symbol,
    }

    store.setRecorderLastTick(tick)

    if (symbol === store.currentMarket) {
      store.setLiveTick(tick)
      store.addTick(tick)
    }

    const latest = useStore.getState().recorder
    if (!latest.scanning || !latest.scanSessionId) return

    const record = createTickRecord(tickData, latest.scanSessionId, latest.nextSequence)
    if (!record) return

    const added = useStore.getState().addRecord(record)
    if (added) {
      console.log('RECORDED SERVER TIME DIGIT:', {
        market: record.market,
        server_time: record.server_time_full,
        second_last_digit: record.second_last_digit,
        quote: record.quote,
        tick_last_digit: record.tick_last_digit,
      })
    }
  }

  private handleMessage(data: any) {
    useStore.getState().markMessageReceived()

    if (data.req_id && this.messageHandlers.has(data.req_id)) {
      const keepHandler = this.messageHandlers.get(data.req_id)?.(data) === true
      if (!keepHandler || data.error) this.messageHandlers.delete(data.req_id)
      return
    }

    if (data.error) {
      this.lastErrorMessage = data.error.message ?? data.error.code ?? 'Deriv API error'
      useStore.getState().setRecorderStatus('ERROR', this.lastErrorMessage)
      return
    }

    if (data.msg_type === 'tick' && data.tick) {
      this.handleLiveTick(data.tick)
    }
  }

  private send(request: any, handler?: MessageHandler) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return
    const reqId = this.reqId++
    request.req_id = reqId
    if (handler) this.messageHandlers.set(reqId, handler)
    this.ws.send(JSON.stringify(request))
  }

  private startHeartbeat() {
    this.stopHeartbeat()
    this.heartbeatTimer = setInterval(() => this.send({ ping: 1 }), 20000)
  }

  private stopHeartbeat() {
    if (!this.heartbeatTimer) return
    clearInterval(this.heartbeatTimer)
    this.heartbeatTimer = null
  }

  private startWatchdog() {
    this.stopWatchdog()
    this.watchdogTimer = setInterval(() => {
      const lastTickTime = useStore.getState().connectionHealth.lastTickTime
      if (!lastTickTime || Date.now() - lastTickTime <= 30000) return
      this.forceReconnect('stale_ticks')
    }, 10000)
  }

  private stopWatchdog() {
    if (!this.watchdogTimer) return
    clearInterval(this.watchdogTimer)
    this.watchdogTimer = null
  }

  async forceReconnect(reason: string) {
    if (this.reconnectLock) return
    this.reconnectLock = true
    this.stopHeartbeat()
    this.stopWatchdog()
    useStore.getState().setRecorderStatus('RECONNECTING')
    useStore.getState().setConnectionHealth({
      websocketStatus: 'reconnecting',
      isStale: true,
      staleReason: reason,
    })

    if (this.ws) {
      this.ws.onclose = null
      this.ws.close()
      this.ws = null
    }

    this.reconnectTimer = setTimeout(async () => {
      this.reconnectLock = false
      await this.connect()
    }, 2000)
  }

  private attemptReconnect(reason: string) {
    if (this.manualDisconnect || this.reconnectTimer) return
    this.reconnectAttempts += 1
    useStore.getState().setConnectionHealth({
      websocketStatus: 'reconnecting',
      reconnectCount: this.reconnectAttempts,
      staleReason: reason,
    })
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.connect()
    }, 3000)
  }

  disconnect() {
    this.manualDisconnect = true
    this.stopHeartbeat()
    this.stopWatchdog()
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.reconnectTimer = null
    this.ws?.close()
    this.ws = null
    this.messageHandlers.clear()
    this.activeMarkets.clear()
    this.isConnecting = false
    this.reconnectLock = false
  }
}

export default DerivWebSocketClient
