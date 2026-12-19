// Finds which single piano key is sounding. No browser APIs here, so it can be tested in Node.
// detect(): pitch of one block of samples (YIN method). Tracker: turns a stream of pitches into "key played" events.

export const BLOCK = 4096; // samples per call to detect()

const half = new Float32Array(BLOCK / 2);
const diff = new Float32Array(1200);

export const freqToMidi = (f) => 69 + 12 * Math.log2(f / 440);

// -> { rms, hit, freq, clear } ; hit: loudness of only the newest 25 ms. freq is 0 when no steady pitch was found. clear: 0..1
export function detect(buf, rate) {
  const n = BLOCK / 2;
  let mean = 0;
  for (let i = 0; i < BLOCK; i++) mean += buf[i];
  mean /= BLOCK;
  let power = 0;
  for (let i = 0; i < n; i++) {
    const v = (buf[2 * i] + buf[2 * i + 1]) / 2 - mean;
    half[i] = v;
    power += v * v;
  }
  const rms = Math.sqrt(power / n);
  let newest = 0;
  for (let i = n - 600; i < n; i++) newest += half[i] * half[i];
  const hit = Math.sqrt(newest / 600);
  if (rms < 1e-5) return { rms, hit, freq: 0, clear: 0 };

  // Difference function at half the sample rate, normalised by its running average.
  const win = n / 2;
  const maxLag = Math.min(win - 2, Math.ceil(rate / 2 / 26)); // just below A0
  let sum = 0;
  diff[0] = 1;
  for (let lag = 1; lag <= maxLag; lag++) {
    let d = 0;
    for (let j = 0; j < win; j++) {
      const e = half[j] - half[j + lag];
      d += e * e;
    }
    sum += d;
    diff[lag] = sum > 0 ? (d * lag) / sum : 1;
  }

  // Every dip is a possible period; take the shortest one that is nearly as deep as the deepest.
  const dips = [];
  let best = 1;
  for (let lag = 3; lag < maxLag; lag++) {
    if (diff[lag] > diff[lag - 1] || diff[lag] >= diff[lag + 1]) continue;
    const [at, depth] = vertex(diff[lag - 1], diff[lag], diff[lag + 1]);
    const value = Math.max(0, depth);
    dips.push([lag + at, value]);
    if (value < best) best = value;
  }
  const pick = dips.find((d) => d[1] <= best + 0.1);
  if (!pick || pick[1] > 0.35) return { rms, hit, freq: 0, clear: 0 };

  // Refine at the full sample rate over more and more periods, for exact tuning.
  let period = pick[0] * 2;
  for (let k = 1; k * period < 900; k *= 2) {
    const mid = Math.round(k * period);
    let low = -1, lowD = Infinity;
    const ds = [];
    for (let lag = mid - 3; lag <= mid + 3; lag++) {
      let d = 0;
      for (let j = 0; j < 2048; j++) {
        const e = buf[j] - buf[j + lag];
        d += e * e;
      }
      ds.push(d);
      if (d < lowD) { lowD = d; low = ds.length - 1; }
    }
    if (low < 1 || low > 5) break;
    period = (mid - 3 + low + vertex(ds[low - 1], ds[low], ds[low + 1])[0]) / k;
  }
  return { rms, hit, freq: rate / period, clear: 1 - pick[1] };
}

// lowest point of the curve through three neighbouring values: [offset, value]
function vertex(a, b, c) {
  const bend = a - 2 * b + c;
  if (bend <= 0) return [0, b];
  const at = (a - c) / (2 * bend);
  return [at, b - ((a - c) * at) / 4];
}

const SAME = 3;      // blocks that must agree before a key counts (about 75 ms)
const RISE = 1.35;   // this much louder than the last 8 blocks, all at once, is a new strike (a ringing string swells slower)
const DEFAULT_GATE = 0.004;

export class Tracker {
  // gate: quietest sound that counts. tune: how far off the piano is, in semitones (-0.5..0.5)
  constructor({ gate = DEFAULT_GATE, tune = 0 } = {}) {
    this.gate = gate;
    this.tune = tune;
    this.key = null;      // the key sounding now
    this.candidate = null;
    this.count = 0;
    this.quiet = 0;
    this.struck = false;  // a new strike that has not been named yet
    this.wait = 0;        // blocks to skip after a strike, while the old tone is still in the block
    this.levels = [];
    this.peak = 0;        // loudest moment of the key sounding now
  }

  // One detect() result in; a { midi, cents, freq, raw } event out when a new key was played, else null.
  push({ rms, hit, freq, clear }) {
    const strike = hit > this.gate && hit > RISE * Math.max(0, ...this.levels);
    this.levels.push(hit);
    this.peak = Math.max(this.peak, hit);
    if (this.levels.length > 8) this.levels.shift();
    if (rms < this.gate) {
      this.candidate = null;
      if (++this.quiet >= 3) this.key = null;
      return null;
    }
    this.quiet = 0;
    if (strike) { this.struck = true; this.wait = 2; this.candidate = null; }
    if (this.wait) { this.wait--; return null; }

    if (!freq || clear < 0.7) { this.candidate = null; return null; }
    const raw = freqToMidi(freq);
    const exact = raw - this.tune;
    const midi = Math.round(exact);
    if (midi < 21 || midi > 108) { this.candidate = null; return null; }
    if (midi !== this.candidate) { this.candidate = midi; this.count = 1; return null; }
    if (++this.count < SAME) return null;

    // the same key again must be a real strike, not the swelling of a fading string
    if (midi === this.key && Math.max(...this.levels) < this.peak * 0.3) this.struck = false;
    if (!this.struck) {
      if (this.key === null) return null; // every key starts with a strike
      if (midi === this.key) return null;
      // A fading string can seem to jump to one of its overtones; only a new strike may do that.
      const gap = Math.abs(midi - this.key);
      if (gap % 12 === 0 || gap % 12 === 7 || this.count < SAME + 2) return null;
    }
    this.key = midi;
    this.struck = false;
    this.peak = Math.max(...this.levels);
    return { midi, cents: Math.round((exact - midi) * 100), freq, raw };
  }
}
