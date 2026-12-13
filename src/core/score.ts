/** The card always has this many hole columns, even while the round has fewer holes. */
export const CARD_HOLES = 9;

/** One hole's column on the card. Nulls are blank cells: no such hole yet, or not played yet. */
export interface CardColumn {
  /** 1-based hole number. */
  number: number;
  par: number | null;
  strokes: number | null;
  /** Strokes minus par, once played. */
  toPar: number | null;
}

export interface Scorecard {
  columns: CardColumn[];
  /** Par for every hole in the round. */
  par: number;
  /** Strokes over the holes played so far. */
  strokes: number;
  /** Score against par over the holes played so far (unplayed holes don't count). */
  toPar: number;
  /** How many holes have a score. */
  played: number;
}

/** Build the card from each hole's par and score (null = not played). No DOM. */
export function scorecard(pars: readonly number[], scores: readonly (number | null)[], size = CARD_HOLES): Scorecard {
  const columns: CardColumn[] = [];
  let par = 0;
  let strokes = 0;
  let toPar = 0;
  let played = 0;
  for (let i = 0; i < Math.max(size, pars.length); i++) {
    const p = pars[i] ?? null;
    const s = p === null ? null : (scores[i] ?? null);
    if (p !== null) par += p;
    if (p !== null && s !== null) {
      strokes += s;
      toPar += s - p;
      played++;
    }
    columns.push({ number: i + 1, par: p, strokes: s, toPar: p !== null && s !== null ? s - p : null });
  }
  return { columns, par, strokes, toPar, played };
}

/** Golf-style score against par: "E" for level, "+2" over, "-1" under. */
export const toParLabel = (diff: number): string => (diff === 0 ? "E" : diff > 0 ? `+${diff}` : `${diff}`);
