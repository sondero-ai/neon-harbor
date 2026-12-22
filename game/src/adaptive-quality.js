// Adaptive resolution: keep the browser game light on weaker GPUs by scaling
// the renderer's pixel ratio down when frames run long, and back up when
// there is headroom. Pure math with no DOM or THREE, so the policy is unit
// tested in Node; main.js feeds it real frame times during live play only
// (never on a frozen ?shot= page, where captures must stay deterministic).
//
// The scale multiplies the quality preset's pixel ratio, so the player's
// High/Low choice still sets the ceiling and this only ever borrows below it.

/** Render scales, best first. 0.55 of a 2.0 ratio is still a 1.1 ratio. */
export const ADAPTIVE_SCALES = [1, 0.85, 0.7, 0.55];

// Frame-time thresholds in milliseconds. A healthy 60 Hz frame is 16.7 ms, so
// stepping down needs sustained frames clearly past one refresh (22 ms) and
// stepping back up needs frames comfortably inside it (17.2 ms). The wide gap
// between the two is the hysteresis that stops oscillation.
const STEP_DOWN_MS = 22;
const STEP_UP_MS = 17.2;
// Decisions are made on a slow cadence and after a cooldown, never per frame:
// a single hitch (a radio track loading, a GC pause) must not blur the game.
const DECISION_SECONDS = 2;
const COOLDOWN_SECONDS = 4;

export class AdaptiveQuality {
  constructor() {
    this.index = 0;
    this.emaMs = 16.7;
    this.windowSeconds = 0;
    this.cooldown = 0;
  }

  get scale() {
    return ADAPTIVE_SCALES[this.index];
  }

  reset() {
    this.index = 0;
    this.emaMs = 16.7;
    this.windowSeconds = 0;
    this.cooldown = 0;
    return this.scale;
  }

  /**
   * Feed one rendered frame. Returns the new scale when it changed, or null
   * when the current scale stands. Absurd frame times (tab switch, debugger
   * pause) are ignored rather than averaged in.
   */
  sample(frameMs, dtSeconds) {
    if (!Number.isFinite(frameMs) || frameMs <= 0 || frameMs > 250) return null;
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return null;
    // Exponential moving average with roughly a half-second memory.
    const alpha = Math.min(1, dtSeconds * 2);
    this.emaMs += (frameMs - this.emaMs) * alpha;
    this.windowSeconds += dtSeconds;
    this.cooldown = Math.max(0, this.cooldown - dtSeconds);
    if (this.windowSeconds < DECISION_SECONDS || this.cooldown > 0) return null;
    this.windowSeconds = 0;
    if (this.emaMs > STEP_DOWN_MS && this.index < ADAPTIVE_SCALES.length - 1) {
      this.index += 1;
      this.cooldown = COOLDOWN_SECONDS;
      return this.scale;
    }
    if (this.emaMs < STEP_UP_MS && this.index > 0) {
      this.index -= 1;
      this.cooldown = COOLDOWN_SECONDS;
      return this.scale;
    }
    return null;
  }
}
