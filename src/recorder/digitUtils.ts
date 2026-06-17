export const extractLastDigit = (quote: unknown): number | null => {
  const digitsOnly = String(quote).replace(/\D/g, '')
  if (digitsOnly.length === 0) return null

  const lastChar = digitsOnly[digitsOnly.length - 1]
  const digit = lastChar.charCodeAt(0) - 48

  if (digit < 0 || digit > 9) return null
  return digit
}

export const getSecondLastDigit = (second: number): number | null => {
  if (!Number.isInteger(second) || second < 0 || second > 59) return null
  return second % 10
}
