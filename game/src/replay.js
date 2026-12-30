// replay.js — GHOST REPLAY: every delivery is recorded frame by frame
// (all stones, not just the thrown one), and the last throw can be played
// back as translucent ghost stones over the live sheet, so a player can
// re-watch the curl, the contact and the roll before calling the next
// shot. Recording is pure data — no DOM — so tools/qa-drills.mjs can
// verify record/playback interpolation headlessly.

/**
 * Records one delivery and plays it back as a ghost. Frames are
 * { t, stones: [{ id, team, x, y, angle, out }] } in seconds from release;
 * sampleAt(t) interpolates between frames so playback is smooth at any
 * frame rate. Playback never touches live match state.
 */
export class GhostReplay {
  constructor() {
    this.label = '';
    this.frames = [];
    this.deliveredId = null;
    this.recording = false;
    this.startedAt = 0;
    this.minInterval = 1 / 30; // 30 fps is plenty for a ghost
  }

  /** Start recording a new delivery; replaces any previous replay. */
  begin(label, deliveredId, now = 0) {
    this.label = label ?? '';
    this.deliveredId = deliveredId ?? null;
    this.frames = [];
    this.recording = true;
    this.startedAt = now;
  }

  /** Record the current stone positions (throttled to minInterval). */
  record(now, stones) {
    if (!this.recording) return false;
    const t = Math.max(0, now - this.startedAt);
    const last = this.frames[this.frames.length - 1];
    if (last && t - last.t < this.minInterval) return false;
    this.frames.push({
      t,
      stones: stones.map((s) => ({
        id: s.id, team: s.team, x: s.x, y: s.y, angle: s.angle, out: !!s.out,
      })),
    });
    return true;
  }

  /** Finish recording, always keeping the final settled frame. */
  finish(now, stones) {
    if (!this.recording) return;
    this.recording = false;
    const t = Math.max(0, now - this.startedAt);
    const last = this.frames[this.frames.length - 1];
    if (!last || t > last.t) {
      this.frames.push({
        t,
        stones: stones.map((s) => ({
          id: s.id, team: s.team, x: s.x, y: s.y, angle: s.angle, out: !!s.out,
        })),
      });
    }
  }

  /**
   * Abandon an in-progress recording (match reset / leaving drills
   * mid-slide). The partial delivery is discarded outright — begin()
   * already replaced any older replay, so nothing playable remains and
   * no stale frames can leak into the next match.
   */
  cancel() {
    this.recording = false;
    this.frames = [];
    this.label = '';
    this.deliveredId = null;
  }

  get hasRecording() {
    return this.frames.length > 1 && this.duration > 0.2;
  }

  get duration() {
    return this.frames.length ? this.frames[this.frames.length - 1].t : 0;
  }

  /** The thrown stone's recorded path, for the ghost lane. */
  deliveredPath() {
    if (this.deliveredId === null) return [];
    const path = [];
    for (const frame of this.frames) {
      const s = frame.stones.find((st) => st.id === this.deliveredId);
      if (s && !s.out) path.push({ x: s.x, y: s.y });
    }
    return path;
  }

  /**
   * Ghost stone positions at replay time t (seconds from release),
   * linearly interpolated between recorded frames. Returns
   * { stones, progress } or null when there is nothing to play.
   */
  sampleAt(t) {
    if (!this.frames.length) return null;
    const clamped = Math.max(0, Math.min(this.duration, t));
    let i = 0;
    while (i < this.frames.length - 2 && this.frames[i + 1].t < clamped) i++;
    const a = this.frames[i];
    const b = this.frames[Math.min(i + 1, this.frames.length - 1)];
    const span = b.t - a.t;
    const k = span > 0 ? Math.max(0, Math.min(1, (clamped - a.t) / span)) : 0;
    const stones = a.stones.map((sa) => {
      const sb = b.stones.find((st) => st.id === sa.id) ?? sa;
      return {
        id: sa.id, team: sa.team,
        x: sa.x + (sb.x - sa.x) * k,
        y: sa.y + (sb.y - sa.y) * k,
        angle: sa.angle + (sb.angle - sa.angle) * k,
        out: k < 0.5 ? sa.out : sb.out,
        delivered: sa.id === this.deliveredId,
      };
    });
    return {
      stones,
      progress: this.duration > 0 ? clamped / this.duration : 1,
      label: this.label,
    };
  }
}
