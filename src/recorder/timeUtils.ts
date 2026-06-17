export interface ServerTimeParts {
  server_date: string
  server_time_full: string
  hour: number
  minute: number
  second: number
  second_last_digit: number
}

const pad = (value: number) => String(value).padStart(2, '0')

export const epochToServerTimeParts = (epoch: number): ServerTimeParts | null => {
  if (!Number.isFinite(epoch)) return null

  const date = new Date(epoch * 1000)
  const hour = date.getUTCHours()
  const minute = date.getUTCMinutes()
  const second = date.getUTCSeconds()

  return {
    server_date: `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`,
    server_time_full: `${pad(hour)}:${pad(minute)}:${pad(second)}`,
    hour,
    minute,
    second,
    second_last_digit: second % 10,
  }
}

export const formatLocalDebugTime = () => {
  const date = new Date()
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export const formatFileTimestamp = () => {
  const date = new Date()
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`
}
