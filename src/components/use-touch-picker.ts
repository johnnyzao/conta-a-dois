import { useSyncExternalStore } from 'react'

const query = globalThis.matchMedia?.('(max-width: 700px), (pointer: coarse)')
const matches = () => !!query?.matches
const subscribe = (listener: () => void) => {
  query?.addEventListener('change', listener)
  return () => query?.removeEventListener('change', listener)
}

export function useTouchPicker() {
  return useSyncExternalStore(subscribe, matches, () => false)
}
