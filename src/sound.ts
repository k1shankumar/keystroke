// A cushioned key bottoming out. Short, uneven resonances give the tap a
// wooden body, while filtered noise adds a little texture to the contact.
function makeTap(audio: AudioContext) {
  const rate = audio.sampleRate
  const buffer = audio.createBuffer(1, Math.ceil(rate * 0.08), rate)
  const samples = buffer.getChannelData(0)
  const smoothing = 1 - Math.exp((-2 * Math.PI * 1400) / rate)
  let soft = 0
  let smooth = 0
  let peak = 0

  for (let i = 0; i < samples.length; i++) {
    const t = i / rate
    const phase = 2 * Math.PI * t
    const attack = Math.sin(Math.min(1, t / 0.003) * Math.PI * 0.5) ** 2

    soft += smoothing * (Math.random() * 2 - 1 - soft)
    smooth += smoothing * (soft - smooth)
    const contact = (soft - smooth) * 5.4 * Math.exp(-t / 0.009)
    const body =
      0.44 * Math.sin(phase * 295) * Math.exp(-t / 0.011) +
      0.4 * Math.sin(phase * 462 + 0.7) * Math.exp(-t / 0.01) +
      0.33 * Math.sin(phase * 763 + 1.5) * Math.exp(-t / 0.006)
    samples[i] = attack * (body + contact)
    peak = Math.max(peak, Math.abs(samples[i]))
  }

  // Keep every variation at a comfortable, predictable level.
  for (let i = 0; i < samples.length; i++) samples[i] *= 0.098 / peak
  return buffer
}

function createKeyboard() {
  const audio = new AudioContext({ latencyHint: 'interactive' })
  const taps = Array.from({ length: 5 }, () => makeTap(audio))
  const tone = audio.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = 1750
  tone.Q.value = -3
  tone.connect(audio.destination)

  let last = -Infinity
  return (key: string) => {
    if (audio.state === 'suspended') void audio.resume()
    const now = audio.currentTime
    // A single input event can commit several characters at once.
    if (now - last < 0.018) return
    last = now
    const tap = audio.createBufferSource()
    tap.buffer = taps[Math.floor(Math.random() * taps.length)]
    const pitch = key === ' ' ? 0.8 : key === 'Backspace' ? 0.9 : 1
    tap.playbackRate.value = pitch * (0.97 + Math.random() * 0.06)
    tap.connect(tone)
    tap.start(now)
  }
}

let play: ReturnType<typeof createKeyboard> | undefined

export function strike(key: string) {
  if (!window.AudioContext) return
  play ??= createKeyboard()
  play(key)
}
