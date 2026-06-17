import { useStore } from '@store/index'

export const useConnection = () =>
  useStore(
    (state) =>
      state.accountInfo.websocketStatus === 'connected' &&
      state.accountInfo.loginStatus === 'connected'
  )

export const useRecorderStats = () => {
  const recorder = useStore((state) => state.recorder)
  return {
    status: recorder.status,
    scanning: recorder.scanning,
    totalRecords: recorder.totalRecords,
    recordsPerMarket: recorder.recordsPerMarket,
  }
}
