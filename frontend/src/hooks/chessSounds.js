import { useSyncExternalStore } from 'react'

const storageKey = 'arena:chess-audio'
const listeners = new Set()
let context
let enabled = true

try {
  enabled = window.localStorage.getItem(storageKey) !== 'off'
} catch {
  // Sound preferences still work when browser storage is unavailable.
}

function unlock() {
  if (!enabled) return
  const AudioEngine = window.AudioContext ?? window.webkitAudioContext
  if (!AudioEngine) return
  try {
    context ??= new AudioEngine()
    void context.resume().catch(() => {})
  } catch {
    // Audio is optional, including in a restricted embedded browser.
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', unlock, { passive: true, capture: true })
  window.addEventListener('keydown', unlock, { passive: true, capture: true })
  window.addEventListener('storage', (event) => {
    if (event.key !== storageKey) return
    enabled = event.newValue !== 'off'
    for (const notify of listeners) notify()
  })
}

function subscribe(notify) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

function setEnabled(value) {
  enabled = Boolean(value)
  try { window.localStorage.setItem(storageKey, enabled ? 'on' : 'off') } catch { /* Optional. */ }
  if (enabled) unlock()
  for (const notify of listeners) notify()
}

export function useChessSoundPreference() {
  return [useSyncExternalStore(subscribe, () => enabled, () => true), setEnabled]
}

const cues = {
  move: [[290, 0, .086, .074], [640, 0, .039, .018]],
  capture: [[210, 0, .108, .082], [544, 0, .065, .035]],
  check: [[290, 0, .082, .057], [443, .075, .12, .032]],
  low: [[372, 0, .13, .037], [312, .08, .15, .025]],
  start: [[330, 0, .16, .035], [440, .08, .17, .027]],
  end: [[392, 0, .17, .031], [294, .1, .22, .028]],
}

export function playChessSound(event) {
  if (!enabled || context?.state !== 'running' || !cues[event]) return
  for (const [frequency, offset, duration, volume] of cues[event]) {
    const start = context.currentTime + offset
    const source = context.createOscillator()
    const envelope = context.createGain()
    source.type = 'triangle'
    source.frequency.setValueAtTime(frequency, start)
    source.frequency.exponentialRampToValueAtTime(frequency * .68, start + duration)
    envelope.gain.setValueAtTime(.0001, start)
    envelope.gain.exponentialRampToValueAtTime(volume, start + .009)
    envelope.gain.exponentialRampToValueAtTime(.0001, start + duration)
    source.connect(envelope).connect(context.destination)
    source.start(start)
    source.stop(start + duration)
    source.onended = () => {
      source.disconnect()
      envelope.disconnect()
    }
  }
}
