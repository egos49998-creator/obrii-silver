// Generated ambient: low detuned drone + whisper of filtered noise + rare silvery chimes. No audio files.
// AudioContext is created lazily on the first user gesture (setAmbient(true) from a click).

type Ctx = AudioContext
let ctx: Ctx | null = null
let master: GainNode | null = null
let chimeTimer = 0
let suspendTimer = 0
let on = false

const MASTER = 0.55

function build(c: Ctx) {
  master = c.createGain()
  master.gain.value = 0
  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -18
  comp.ratio.value = 3
  master.connect(comp).connect(c.destination)

  /* drone: detuned sines -> lowpass with slow LFO on cutoff */
  const droneLp = c.createBiquadFilter()
  droneLp.type = 'lowpass'
  droneLp.frequency.value = 420
  droneLp.Q.value = 0.6
  const droneGain = c.createGain()
  droneGain.gain.value = 0.16
  droneLp.connect(droneGain).connect(master)
  const notes: Array<[number, number, number]> = [
    // freq, detune (cents), gain
    [55, -6, 0.55],
    [55, 7, 0.45],
    [82.41, 3, 0.28],
    [110, -4, 0.18],
    [164.81, 9, 0.06],
  ]
  for (const [f, det, g] of notes) {
    const o = c.createOscillator()
    o.type = 'sine'
    o.frequency.value = f
    o.detune.value = det
    const og = c.createGain()
    og.gain.value = g
    o.connect(og).connect(droneLp)
    o.start()
  }
  const lfo = c.createOscillator()
  lfo.frequency.value = 0.045
  const lfoDepth = c.createGain()
  lfoDepth.gain.value = 180
  lfo.connect(lfoDepth).connect(droneLp.frequency)
  lfo.start()
  const ampLfo = c.createOscillator()
  ampLfo.frequency.value = 0.07
  const ampDepth = c.createGain()
  ampDepth.gain.value = 0.04
  ampLfo.connect(ampDepth).connect(droneGain.gain)
  ampLfo.start()

  /* whisper: looped noise through a soft bandpass */
  const len = c.sampleRate * 3
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    last = last * 0.96 + (Math.random() * 2 - 1) * 0.04 // pinkish
    data[i] = last * 3
  }
  const noise = c.createBufferSource()
  noise.buffer = buf
  noise.loop = true
  const bp = c.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 900
  bp.Q.value = 0.5
  const ng = c.createGain()
  ng.gain.value = 0.035
  noise.connect(bp).connect(ng).connect(master)
  noise.start()
  const nLfo = c.createOscillator()
  nLfo.frequency.value = 0.03
  const nDepth = c.createGain()
  nDepth.gain.value = 0.02
  nLfo.connect(nDepth).connect(ng.gain)
  nLfo.start()

  /* shared space for chimes: feedback delay with damping */
  const send = c.createGain()
  const delay = c.createDelay(2)
  delay.delayTime.value = 0.43
  const fb = c.createGain()
  fb.gain.value = 0.42
  const damp = c.createBiquadFilter()
  damp.type = 'lowpass'
  damp.frequency.value = 2600
  send.connect(delay)
  delay.connect(damp).connect(fb).connect(delay)
  damp.connect(master)
  send.connect(master)
  chimeBus = send
}

let chimeBus: GainNode | null = null
const BELL = [1318.5, 1567.98, 1760, 1975.53, 2349.32, 2637.02]
const PARTIALS: Array<[number, number, number]> = [
  // ratio, gain, decay seconds — inharmonic like a small silver bell
  [1, 1, 5.5],
  [2.76, 0.32, 3],
  [5.4, 0.12, 1.6],
  [8.93, 0.04, 0.8],
]

function chime() {
  if (!ctx || !chimeBus || !on) return
  const t = ctx.currentTime + 0.05
  const base = BELL[Math.floor(Math.random() * BELL.length)] / (Math.random() < 0.4 ? 2 : 1)
  const vel = 0.012 + Math.random() * 0.012
  const pan = ctx.createStereoPanner()
  pan.pan.value = Math.random() * 1.2 - 0.6
  pan.connect(chimeBus)
  for (const [ratio, g, decay] of PARTIALS) {
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.value = base * ratio
    const env = ctx.createGain()
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(vel * g, t + 0.012)
    env.gain.exponentialRampToValueAtTime(0.00001, t + decay)
    o.connect(env).connect(pan)
    o.start(t)
    o.stop(t + decay + 0.1)
  }
}

function scheduleChimes() {
  window.clearTimeout(chimeTimer)
  if (!on) return
  chimeTimer = window.setTimeout(() => {
    chime()
    if (Math.random() < 0.35) window.setTimeout(chime, 380 + Math.random() * 500)
    scheduleChimes()
  }, 6000 + Math.random() * 9000)
}

/** Turn the ambient on/off with a smooth fade. Must first be called from a user gesture. */
export function setAmbient(next: boolean) {
  on = next
  if (next) {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      ctx = new AC()
      build(ctx)
    }
    window.clearTimeout(suspendTimer)
    void ctx.resume()
    const g = master!.gain
    g.cancelScheduledValues(ctx.currentTime)
    g.setValueAtTime(g.value, ctx.currentTime)
    g.setTargetAtTime(MASTER, ctx.currentTime, 1.1)
    window.setTimeout(chime, 2200)
    scheduleChimes()
  } else if (ctx && master) {
    window.clearTimeout(chimeTimer)
    const g = master.gain
    g.cancelScheduledValues(ctx.currentTime)
    g.setValueAtTime(g.value, ctx.currentTime)
    g.setTargetAtTime(0, ctx.currentTime, 0.35)
    window.clearTimeout(suspendTimer)
    suspendTimer = window.setTimeout(() => { if (!on) void ctx?.suspend() }, 2200)
  }
}

/* pause while the tab is hidden */
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return
    if (document.hidden) void ctx.suspend()
    else if (on) void ctx.resume()
  })
}
