import { useEffect, useSyncExternalStore } from 'react'
import { runner, type RunnerSnapshot } from './runner'

/** Subscribe to the local engine queue and make sure it is awake. */
export function useRunner(): RunnerSnapshot {
  const snapshot = useSyncExternalStore(
    runner.subscribe,
    runner.getSnapshot,
    () => runner.getSnapshot(),
  )
  useEffect(() => {
    void runner.init()
  }, [])
  return snapshot
}
