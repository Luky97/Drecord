import type { DigitMatrix, HourSummaryRow, MinuteSecondSummaryRow, PercentageRow, TickRecord } from '../types'

export const createEmptyMatrix = (): DigitMatrix =>
  Array.from({ length: 10 }, () => Array(10).fill(0))

export const cloneMatrix = (matrix: DigitMatrix): DigitMatrix => matrix.map((row) => [...row])

export const updateMatrix = (matrix: DigitMatrix, secondLastDigit: number, tickLastDigit: number): DigitMatrix => {
  const next = cloneMatrix(matrix)
  if (Number.isInteger(secondLastDigit) && Number.isInteger(tickLastDigit)) {
    if (secondLastDigit >= 0 && secondLastDigit <= 9 && tickLastDigit >= 0 && tickLastDigit <= 9) {
      next[secondLastDigit][tickLastDigit] += 1
    }
  }
  return next
}

export const buildPercentages = (matrix: DigitMatrix): PercentageRow[] =>
  matrix.map((row, second_last_digit) => {
    const total = row.reduce((sum, value) => sum + value, 0)
    return {
      second_last_digit,
      percentages: row.map((count, tick_last_digit) => ({
        tick_last_digit,
        count,
        percentage: total ? (count / total) * 100 : 0,
      })),
    }
  })

export const buildHourSummary = (records: TickRecord[]): HourSummaryRow[] => {
  const groups = new Map<string, HourSummaryRow>()

  for (const record of records) {
    const key = `${record.market}|${record.hour}|${record.second_last_digit}|${record.tick_last_digit}`
    const existing = groups.get(key)
    if (existing) {
      existing.count += 1
    } else {
      groups.set(key, {
        market: record.market,
        hour: record.hour,
        second_last_digit: record.second_last_digit,
        tick_last_digit: record.tick_last_digit,
        count: 1,
      })
    }
  }

  return Array.from(groups.values()).sort((a, b) =>
    a.market.localeCompare(b.market) ||
    a.hour - b.hour ||
    a.second_last_digit - b.second_last_digit ||
    a.tick_last_digit - b.tick_last_digit
  )
}

export const buildMinuteSecondSummary = (records: TickRecord[]): MinuteSecondSummaryRow[] => {
  const groups = new Map<string, MinuteSecondSummaryRow>()

  for (const record of records) {
    const key = [
      record.market,
      record.hour,
      record.minute,
      record.second,
      record.second_last_digit,
      record.tick_last_digit,
    ].join('|')
    const existing = groups.get(key)
    if (existing) {
      existing.count += 1
    } else {
      groups.set(key, {
        market: record.market,
        hour: record.hour,
        minute: record.minute,
        second: record.second,
        second_last_digit: record.second_last_digit,
        tick_last_digit: record.tick_last_digit,
        count: 1,
      })
    }
  }

  return Array.from(groups.values()).sort((a, b) =>
    a.market.localeCompare(b.market) ||
    a.hour - b.hour ||
    a.minute - b.minute ||
    a.second - b.second ||
    a.second_last_digit - b.second_last_digit ||
    a.tick_last_digit - b.tick_last_digit
  )
}
