let audio: AudioContext | undefined,
  last = -1
export function unlock() {
  if (!window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
}
export function pop(erase = false) {
  if (!audio || audio.state !== 'running' || audio.currentTime - last < 0.074) return
  last = audio.currentTime
  for (const i of [0, 1]) {
    const osc = audio.createOscillator(),
      level = audio.createGain()
    const at = last + i * 0.065,
      hz = (erase ? 430 : 341 + Math.random() * 115) * (i ? 1.61 : 1)
    osc.frequency.setValueAtTime(hz, at)
    osc.frequency.exponentialRampToValueAtTime(hz * (erase ? 0.42 : 1.65), at + 0.062)
    level.gain.setValueAtTime(0.0001, at)
    level.gain.exponentialRampToValueAtTime(i ? 0.024 : 0.057, at + 0.008)
    level.gain.exponentialRampToValueAtTime(0.0001, at + 0.139)
    osc.connect(level).connect(audio.destination)
    osc.start(at)
    osc.stop(at + 0.144)
  }
}
