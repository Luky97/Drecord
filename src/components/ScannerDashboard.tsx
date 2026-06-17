import { Download, FileJson, FileSpreadsheet, Play, RotateCcw, Square, Trash2 } from 'lucide-react'
import { useStore } from '@store/index'
import DerivWebSocketClient from '@api/DerivWebSocketClient'
import { RECORDER_MARKETS } from '../recorder/tickRecorder'
import { exportCSV, exportExcel, exportJSON } from '../recorder/exportService'
import { buildPercentages } from '../recorder/summaryAnalyzer'

interface ScannerDashboardProps {
  service: DerivWebSocketClient | null
}

export const ScannerDashboard = ({ service }: ScannerDashboardProps) => {
  const recorder = useStore((state) => state.recorder)
  const toggleMarket = useStore((state) => state.toggleRecorderMarket)
  const setAllMarkets = useStore((state) => state.setAllRecorderMarkets)
  const resetRecords = useStore((state) => state.resetRecords)
  const resetMarketRecords = useStore((state) => state.resetMarketRecords)
  const currentMarket = useStore((state) => state.currentMarket)

  const latestRows = recorder.records.slice(0, 1000)
  const percentages = buildPercentages(recorder.overallMatrix)
  const allSelected = RECORDER_MARKETS.every((market) => recorder.selectedMarkets.includes(market))

  const startScan = () => {
    service?.startScan()
  }

  const stopScan = () => {
    service?.stopScan()
  }

  const handleResetRecords = () => {
    if (!window.confirm('Clear all recorded tick rows?')) return
    resetRecords()
  }

  const handleResetMarketRecords = () => {
    if (!window.confirm(`Clear records for ${currentMarket} only?`)) return
    resetMarketRecords(currentMarket)
  }

  return (
    <div className="space-y-6">
      <div className="glass-glow rounded-2xl p-6 border border-neon-blue/20">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-6">
          <div>
            <p className="text-neon-cyan text-xs tracking-widest">ACTIVE MODE</p>
            <h2 className="text-2xl font-bold text-neon-green mt-2">SERVER TIME DIGIT RECORDER</h2>
            <p className="text-gray-300 text-sm mt-2">
              Research only: Deriv server second last digit vs tick quote last digit.
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={startScan}
              disabled={!service || recorder.scanning || recorder.selectedMarkets.length === 0}
              className="py-3 px-4 rounded-lg font-bold bg-neon-green text-space-900 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Play size={18} /> Start Scan
            </button>
            <button
              type="button"
              onClick={stopScan}
              disabled={!recorder.scanning}
              className="py-3 px-4 rounded-lg font-bold bg-neon-red text-white disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Square size={18} /> Stop Scan
            </button>
            <button
              type="button"
              onClick={handleResetRecords}
              className="py-3 px-4 rounded-lg font-bold bg-space-700 border border-neon-red/40 text-neon-red flex items-center justify-center gap-2"
            >
              <Trash2 size={18} /> Reset Records
            </button>
            <button
              type="button"
              onClick={handleResetMarketRecords}
              className="py-3 px-4 rounded-lg font-bold bg-space-700 border border-neon-orange/40 text-neon-orange flex items-center justify-center gap-2"
            >
              <RotateCcw size={18} /> Reset Market
            </button>
          </div>
        </div>

        {recorder.errorMessage && (
          <div className="mt-4 p-3 rounded-lg bg-neon-red/10 border border-neon-red/30 text-neon-red text-sm">
            {recorder.errorMessage}
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
          {[
            ['Scanner', recorder.status],
            ['Session ID', recorder.scanSessionId ?? '-'],
            ['Total Records', recorder.totalRecords],
            ['Last Market', recorder.lastReceivedMarket ?? '-'],
            ['Last Quote', recorder.lastQuote ?? '-'],
            ['Tick Digit', recorder.lastTickDigit ?? '-'],
            ['Last Second', recorder.lastSecond ?? '-'],
            ['Second Digit', recorder.lastSecondLastDigit ?? '-'],
          ].map(([label, value]) => (
            <div key={label} className="p-4 rounded-lg bg-space-700/50 border border-neon-blue/20">
              <p className="text-neon-cyan text-xs mb-1">{label}</p>
              <p className="text-white font-bold break-words">{value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="glass-glow rounded-2xl p-6 border border-neon-blue/20">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
          <p className="text-neon-cyan text-xs tracking-wider">1HZ MARKETS TO RECORD</p>
          <label className="flex items-center gap-2 text-sm text-gray-200">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={(event) => setAllMarkets(event.target.checked)}
              className="accent-neon-cyan"
            />
            Select All Markets
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {RECORDER_MARKETS.map((market) => (
            <label key={market} className="flex items-center justify-between p-3 rounded-lg bg-space-700/50 border border-neon-blue/20">
              <span className="font-bold text-white">{market}</span>
              <input
                type="checkbox"
                checked={recorder.selectedMarkets.includes(market)}
                onChange={() => toggleMarket(market)}
                disabled={recorder.scanning}
                className="accent-neon-cyan"
              />
            </label>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MatrixCard title="Overall Matrix" matrix={recorder.overallMatrix} />
        <div className="glass-glow rounded-2xl p-6 border border-neon-blue/20">
          <p className="text-neon-cyan text-xs tracking-wider mb-4">RECORDS PER MARKET</p>
          <div className="space-y-3">
            {RECORDER_MARKETS.map((market) => (
              <div key={market} className="flex items-center justify-between p-3 rounded-lg bg-space-700/50">
                <span className="text-white font-bold">{market}</span>
                <span className="text-neon-green font-mono">{recorder.recordsPerMarket[market] ?? 0}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="glass-glow rounded-2xl p-6 border border-neon-blue/20">
        <p className="text-neon-cyan text-xs tracking-wider mb-4">PERCENTAGES BY SECOND LAST DIGIT</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-neon-blue border-b border-neon-blue/20">
                <th className="py-2 text-left">Second Digit</th>
                {Array.from({ length: 10 }, (_, digit) => (
                  <th key={digit} className="py-2 text-right">Tick {digit}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {percentages.map((row) => (
                <tr key={row.second_last_digit} className="border-b border-space-600/40">
                  <td className="py-2 text-white font-bold">{row.second_last_digit}</td>
                  {row.percentages.map((item) => (
                    <td key={item.tick_last_digit} className="py-2 text-right text-gray-300">
                      {item.percentage.toFixed(1)}%
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass-glow rounded-2xl p-6 border border-neon-blue/20">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
          <p className="text-neon-cyan text-xs tracking-wider">LATEST 1000 RECORDS</p>
          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => exportCSV(recorder.records)}
              className="py-2 px-3 rounded-lg bg-space-700 border border-neon-cyan/30 text-neon-cyan font-bold flex items-center justify-center gap-2"
            >
              <Download size={16} /> CSV
            </button>
            <button
              type="button"
              onClick={() => exportExcel(recorder.records, recorder.overallMatrix, recorder.perMarketMatrix)}
              className="py-2 px-3 rounded-lg bg-space-700 border border-neon-green/30 text-neon-green font-bold flex items-center justify-center gap-2"
            >
              <FileSpreadsheet size={16} /> Excel
            </button>
            <button
              type="button"
              onClick={() => exportJSON(recorder.records, recorder.overallMatrix, recorder.perMarketMatrix)}
              className="py-2 px-3 rounded-lg bg-space-700 border border-neon-purple/30 text-neon-purple font-bold flex items-center justify-center gap-2"
            >
              <FileJson size={16} /> JSON
            </button>
          </div>
        </div>
        <div className="overflow-x-auto max-h-[520px]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-space-800">
              <tr className="text-neon-blue border-b border-neon-blue/20">
                {['#', 'Market', 'Server Date', 'Server Time', 'Hour', 'Minute', 'Second', 'Second Last Digit', 'Quote', 'Tick Last Digit', 'Epoch'].map((header) => (
                  <th key={header} className="py-3 px-3 text-left whitespace-nowrap">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {latestRows.map((record) => (
                <tr key={record.record_id} className="border-b border-space-600/40">
                  <td className="py-2 px-3 text-gray-300">{record.recorded_sequence_number}</td>
                  <td className="py-2 px-3 text-white font-bold">{record.market}</td>
                  <td className="py-2 px-3 text-gray-300">{record.server_date}</td>
                  <td className="py-2 px-3 text-neon-cyan font-mono">{record.server_time_full}</td>
                  <td className="py-2 px-3 text-gray-300">{record.hour}</td>
                  <td className="py-2 px-3 text-gray-300">{record.minute}</td>
                  <td className="py-2 px-3 text-gray-300">{record.second}</td>
                  <td className="py-2 px-3 text-neon-green font-bold">{record.second_last_digit}</td>
                  <td className="py-2 px-3 text-white font-mono">{record.quote}</td>
                  <td className="py-2 px-3 text-neon-orange font-bold">{record.tick_last_digit}</td>
                  <td className="py-2 px-3 text-gray-300">{record.epoch}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

const MatrixCard = ({ title, matrix }: { title: string; matrix: number[][] }) => (
  <div className="glass-glow rounded-2xl p-6 border border-neon-blue/20">
    <p className="text-neon-cyan text-xs tracking-wider mb-4">{title}</p>
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-neon-blue border-b border-neon-blue/20">
            <th className="py-2 text-left">Second</th>
            {Array.from({ length: 10 }, (_, digit) => (
              <th key={digit} className="py-2 text-right">T{digit}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, secondDigit) => (
            <tr key={secondDigit} className="border-b border-space-600/40">
              <td className="py-2 text-white font-bold">{secondDigit}</td>
              {row.map((count, tickDigit) => (
                <td key={tickDigit} className="py-2 text-right text-gray-300">{count}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
)
