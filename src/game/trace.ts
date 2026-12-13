/** One physics step of the current shot: where the ball was, how fast, and when (s since the shot). */
export interface TracePoint {
  x: number;
  y: number;
  speed: number;
  t: number;
}

/** A wall bounce: which wall (index into the course's wall list) and when. */
export interface TraceHit {
  wall: number;
  t: number;
}

/** Most points kept per shot: 30 s at 120 steps a second, far longer than any shot rolls. */
export const MAX_TRACE_POINTS = 3600;

/** Records the current shot for the debug view. Cleared when a new shot is taken. No DOM. */
export class ShotTrace {
  points: TracePoint[] = [];
  hits: TraceHit[] = [];
  /** Seconds since the shot was taken. */
  time = 0;

  clear(): void {
    this.points = [];
    this.hits = [];
    this.time = 0;
  }

  record(x: number, y: number, speed: number, dt: number): void {
    this.time += dt;
    if (this.points.length < MAX_TRACE_POINTS) this.points.push({ x, y, speed, t: this.time });
  }

  hit(wall: number): void {
    this.hits.push({ wall, t: this.time });
  }

  /** Seconds since `wall` was last hit, or Infinity if it hasn't been this shot. */
  sinceHit(wall: number): number {
    for (let i = this.hits.length - 1; i >= 0; i--) if (this.hits[i].wall === wall) return this.time - this.hits[i].t;
    return Infinity;
  }
}

/** True when the page URL asks for the debug view: ?debug=1 (or true / on / yes, or a bare ?debug). */
export function debugFromQuery(search: string): boolean {
  const params = new URLSearchParams(search);
  if (!params.has("debug")) return false;
  const v = (params.get("debug") ?? "").toLowerCase();
  return v === "" || v === "1" || v === "true" || v === "on" || v === "yes";
}
