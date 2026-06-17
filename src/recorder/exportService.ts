import type { DigitMatrix, TickRecord } from '../types'
import { buildHourSummary, buildMinuteSecondSummary, buildPercentages } from './summaryAnalyzer'
import { formatFileTimestamp } from './timeUtils'

const columns: Array<keyof TickRecord> = [
  'record_id',
  'market',
  'epoch',
  'server_date',
  'server_time_full',
  'hour',
  'minute',
  'second',
  'second_last_digit',
  'quote',
  'tick_last_digit',
  'scan_session_id',
  'recorded_sequence_number',
  'recorded_at_local_time',
]

const download = (content: BlobPart, type: string, extension: string) => {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `deriv_server_time_digit_records_${formatFileTimestamp()}.${extension}`
  link.click()
  URL.revokeObjectURL(url)
}

const csvEscape = (value: unknown) => {
  const text = String(value ?? '')
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const matrixToRows = (matrix: DigitMatrix) =>
  matrix.map((row, secondLastDigit) => ({
    second_last_digit: secondLastDigit,
    ...Object.fromEntries(row.map((value, digit) => [`tick_digit_${digit}`, value])),
  }))

const xmlEscape = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

const worksheetXml = (name: string, rows: Record<string, unknown>[]) => {
  const headers = rows[0] ? Object.keys(rows[0]) : []
  return `
    <Worksheet ss:Name="${xmlEscape(name)}">
      <Table>
        <Row>${headers.map((header) => `<Cell><Data ss:Type="String">${xmlEscape(header)}</Data></Cell>`).join('')}</Row>
        ${rows
          .map((row) => `
            <Row>
              ${headers
                .map((header) => {
                  const value = row[header]
                  const type = typeof value === 'number' && Number.isFinite(value) ? 'Number' : 'String'
                  return `<Cell><Data ss:Type="${type}">${xmlEscape(value)}</Data></Cell>`
                })
                .join('')}
            </Row>
          `)
          .join('')}
      </Table>
    </Worksheet>
  `
}

export const exportCSV = (records: TickRecord[]) => {
  const csv = [
    columns.join(','),
    ...records.map((record) => columns.map((column) => csvEscape(record[column])).join(',')),
  ].join('\n')
  download(csv, 'text/csv;charset=utf-8', 'csv')
}

export const exportJSON = (
  records: TickRecord[],
  overallMatrix: DigitMatrix,
  perMarketMatrix: Record<string, DigitMatrix>
) => {
  const payload = {
    raw_records: records,
    summaries: {
      overall_matrix: overallMatrix,
      per_market_matrix: perMarketMatrix,
      percentages: buildPercentages(overallMatrix),
      hour_summary: buildHourSummary(records),
      minute_second_summary: buildMinuteSecondSummary(records),
    },
  }
  download(JSON.stringify(payload, null, 2), 'application/json;charset=utf-8', 'json')
}

export const exportExcel = (
  records: TickRecord[],
  overallMatrix: DigitMatrix,
  perMarketMatrix: Record<string, DigitMatrix>
) => {
  const percentageRows = buildPercentages(overallMatrix).flatMap((row) =>
    row.percentages.map((item) => ({
      second_last_digit: row.second_last_digit,
      tick_last_digit: item.tick_last_digit,
      count: item.count,
      percentage: item.percentage.toFixed(4),
    }))
  )
  const perMarketRows = Object.entries(perMarketMatrix).flatMap(([market, matrix]) =>
    matrixToRows(matrix).map((row) => ({ market, ...row }))
  )
  const workbook = `<?xml version="1.0"?>
    <?mso-application progid="Excel.Sheet"?>
    <Workbook
      xmlns="urn:schemas-microsoft-com:office:spreadsheet"
      xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
      ${worksheetXml('Raw Records', records as unknown as Record<string, unknown>[])}
      ${worksheetXml('Overall Matrix', matrixToRows(overallMatrix))}
      ${worksheetXml('Per Market Matrix', perMarketRows)}
      ${worksheetXml('Percentages', percentageRows)}
      ${worksheetXml('Hour Summary', buildHourSummary(records) as unknown as Record<string, unknown>[])}
      ${worksheetXml('Minute Second Summary', buildMinuteSecondSummary(records) as unknown as Record<string, unknown>[])}
    </Workbook>
  `
  download(workbook, 'application/vnd.ms-excel;charset=utf-8', 'xls')
}
