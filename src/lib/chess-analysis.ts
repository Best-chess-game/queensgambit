import { Chess, type Move } from "chess.js";
import { VALUE } from "./chess-ai";

export type Classification =
  | "brilliant"
  | "great"
  | "best"
  | "good"
  | "book"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "miss"
  | "forced";

export type AnalyzedMove = {
  san: string;
  from: string;
  to: string;
  color: "w" | "b";
  classification: Classification;
  evalBefore: number;
  evalAfter: number;
  bestSan: string;
  cpl: number;
};

export type PlayerSummary = {
  brilliant: number;
  great: number;
  best: number;
  good: number;
  book: number;
  inaccuracy: number;
  mistake: number;
  blunder: number;
  miss: number;
  forced: number;
  accuracy: number;
};

export type GameAnalysis = {
  moves: AnalyzedMove[];
  white: PlayerSummary;
  black: PlayerSummary;
};

function evalStatic(g: Chess, me: "w" | "b"): number {
  let s = 0;
  const board = g.board();
  for (let r = 0; r < 8; r++) {
    const row = board[r]!;
    for (let f = 0; f < 8; f++) {
      const c = row[f];
      if (!c) continue;
      const sign = c.color === me ? 1 : -1;
      const center = 3.5 - Math.max(Math.abs(3.5 - f), Math.abs(3.5 - (7 - r)));
      let v = (VALUE[c.type] ?? 0) * 100;
      if (c.type === "p") {
        const adv = c.color === "w" ? 7 - r : r;
        v += adv * 8 + center * 4;
      } else if (c.type === "n") v += center * 12;
      else if (c.type === "b") v += center * 8;
      else if (c.type === "r") v += (c.color === "w" ? 7 - r : r) * 3;
      else if (c.type === "q") v += center * 3;
      else if (c.type === "k") v -= center * 6;
      s += sign * v;
    }
  }
  return s;
}

function evalFull(g: Chess, me: "w" | "b"): number {
  if (g.isCheckmate()) return g.turn() === me ? -100000 : 100000;
  if (g.isDraw()) return 0;
  let s = evalStatic(g, me);
  if (g.inCheck()) s += g.turn() === me ? -20 : 20;
  return Math.round(s);
}

function ab(g: Chess, depth: number, a: number, b: number, me: "w" | "b"): number {
  if (depth === 0) {
    if (g.inCheck() && g.moves().length === 0) return g.turn() === me ? -100000 : 100000;
    return evalStatic(g, me);
  }
  const moves = g.moves({ verbose: true });
  if (moves.length === 0) {
    if (g.inCheck()) return g.turn() === me ? -100000 : 100000;
    return 0;
  }
  moves.sort(
    (x, y) =>
      (y.captured ? (VALUE[y.captured] ?? 0) : 0) - (x.captured ? (VALUE[x.captured] ?? 0) : 0),
  );
  const max = g.turn() === me;
  let best = max ? -Infinity : Infinity;
  for (const m of moves) {
    g.move(m);
    const v = ab(g, depth - 1, a, b, me);
    g.undo();
    if (max) {
      best = Math.max(best, v);
      a = Math.max(a, v);
    } else {
      best = Math.min(best, v);
      b = Math.min(b, v);
    }
    if (b <= a) break;
  }
  return best;
}

const SEARCH_DEPTH = 2;

function searchRoot(g: Chess, me: "w" | "b"): { move: Move; score: number }[] {
  const moves = g.moves({ verbose: true });
  const scored = moves.map((m) => {
    g.move(m);
    const v = ab(g, SEARCH_DEPTH - 1, -Infinity, Infinity, me);
    g.undo();
    return { move: m, score: v };
  });
  scored.sort((x, y) => y.score - x.score);
  return scored;
}

const COMMON_OPENING = new Set([
  "e4",
  "d4",
  "Nf3",
  "c4",
  "e5",
  "c5",
  "e6",
  "c6",
  "d5",
  "Nf6",
  "Nc6",
  "Nc3",
  "Bb5",
  "Bc4",
  "Bg5",
  "Bf4",
  "Be2",
  "Be7",
  "Bf8",
  "b5",
  "a6",
  "h6",
  "d6",
  "O-O",
  "Re1",
  "Re8",
  "b3",
  "Bb2",
  "Bb7",
  "exd5",
  "cxd4",
  "dxe5",
]);

const isBookMove = (san: string, ply: number): boolean => ply <= 8 && COMMON_OPENING.has(san);

function classify(
  g: Chess,
  move: Move,
  ply: number,
  prevCpl: number,
): {
  classification: Classification;
  evalBefore: number;
  evalAfter: number;
  bestSan: string;
  cpl: number;
} {
  const me = move.color;
  const evalBefore = evalFull(g, me);
  const legalMoves = g.moves({ verbose: true });

  if (legalMoves.length === 1) {
    g.move(move);
    const evalAfter = -ab(g, SEARCH_DEPTH - 1, -Infinity, Infinity, me === "w" ? "b" : "w");
    g.undo();
    return { classification: "forced", evalBefore, evalAfter, bestSan: move.san, cpl: 0 };
  }

  const scored = searchRoot(g, me);
  const best = scored[0]!;
  const actual = scored.find(
    (x) =>
      x.move.from === move.from && x.move.to === move.to && x.move.promotion === move.promotion,
  );
  const actualScore = actual?.score ?? best.score - 500;
  const cpl = Math.max(0, Math.round(best.score - actualScore));

  g.move(move);
  const givesCheck = g.inCheck();
  const isMate = g.isCheckmate();
  g.undo();

  const evalAfter = actualScore;
  const isBest = cpl <= 15;

  if (isBookMove(move.san, ply) && cpl <= 40) {
    return { classification: "book", evalBefore, evalAfter, bestSan: best.move.san, cpl };
  }

  if (prevCpl >= 300 && cpl > 80 && !isBest) {
    return { classification: "miss", evalBefore, evalAfter, bestSan: best.move.san, cpl };
  }

  if (isBest || isMate) {
    const sacrificed =
      !move.captured &&
      (() => {
        g.move(move);
        const replies = g.moves({ verbose: true }).filter((r) => r.captured && r.to === move.to);
        g.undo();
        return replies.some((r) => (VALUE[r.piece] ?? 0) * 100 < (VALUE[move.piece] ?? 0) * 100);
      })();
    if (sacrificed && cpl <= 15 && !isMate) {
      return { classification: "brilliant", evalBefore, evalAfter, bestSan: best.move.san, cpl };
    }
    if (!move.captured && !givesCheck && !isMate && cpl <= 15 && ply > 10 && evalBefore < 50) {
      return { classification: "great", evalBefore, evalAfter, bestSan: best.move.san, cpl };
    }
    return { classification: "best", evalBefore, evalAfter, bestSan: best.move.san, cpl };
  }

  if (cpl <= 60)
    return { classification: "good", evalBefore, evalAfter, bestSan: best.move.san, cpl };
  if (cpl <= 120)
    return { classification: "inaccuracy", evalBefore, evalAfter, bestSan: best.move.san, cpl };
  if (cpl <= 300)
    return { classification: "mistake", evalBefore, evalAfter, bestSan: best.move.san, cpl };
  return { classification: "blunder", evalBefore, evalAfter, bestSan: best.move.san, cpl };
}

export function classifySingleMove(
  fenBefore: string,
  san: string,
  ply: number,
  prevCpl: number,
): AnalyzedMove | null {
  try {
    const g = new Chess(fenBefore);
    let moved: Move;
    try {
      moved = g.move(san);
    } catch {
      return null;
    }
    g.undo();
    const legal = g.moves({ verbose: true }) as Move[];
    const found = legal.find(
      (x) => x.from === moved.from && x.to === moved.to && x.promotion === moved.promotion,
    );
    if (!found) return null;
    const result = classify(g, found, ply, prevCpl);
    return {
      san: found.san,
      from: found.from,
      to: found.to,
      color: found.color,
      classification: result.classification,
      evalBefore: result.evalBefore,
      evalAfter: result.evalAfter,
      bestSan: result.bestSan,
      cpl: result.cpl,
    };
  } catch {
    return null;
  }
}

export function analyzeMoves(sans: string[]): GameAnalysis {
  try {
    const replay = new Chess();
    const analyzed: AnalyzedMove[] = [];
    let prevCpl = 0;

    for (let i = 0; i < sans.length; i++) {
      let moved: Move;
      try {
        moved = replay.move(sans[i]!);
      } catch {
        break;
      }
      replay.undo();
      const legal = replay.moves({ verbose: true }) as Move[];
      const found = legal.find(
        (x) => x.from === moved.from && x.to === moved.to && x.promotion === moved.promotion,
      );
      if (!found) break;
      const result = classify(replay, found, i, prevCpl);
      analyzed.push({
        san: found.san,
        from: found.from,
        to: found.to,
        color: found.color,
        classification: result.classification,
        evalBefore: result.evalBefore,
        evalAfter: result.evalAfter,
        bestSan: result.bestSan,
        cpl: result.cpl,
      });
      prevCpl = result.cpl;
      replay.move(found);
    }

    return {
      moves: analyzed,
      white: summarize(analyzed, "w"),
      black: summarize(analyzed, "b"),
    };
  } catch {
    const empty = {
      brilliant: 0,
      great: 0,
      best: 0,
      good: 0,
      book: 0,
      inaccuracy: 0,
      mistake: 0,
      blunder: 0,
      miss: 0,
      forced: 0,
      accuracy: 100,
    };
    return { moves: [], white: { ...empty }, black: { ...empty } };
  }
}

function summarize(moves: AnalyzedMove[], color: "w" | "b"): PlayerSummary {
  const mine = moves.filter((m) => m.color === color);
  const s: PlayerSummary = {
    brilliant: 0,
    great: 0,
    best: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
    miss: 0,
    forced: 0,
    accuracy: 100,
  };
  let totalCpl = 0;
  let counted = 0;
  for (const m of mine) {
    s[m.classification]++;
    if (m.classification !== "book" && m.classification !== "forced") {
      totalCpl += m.cpl;
      counted++;
    }
  }
  if (counted > 0) {
    const avgCpl = totalCpl / counted;
    s.accuracy = Math.max(0, Math.min(100, Math.round(100 * (1 - avgCpl / (avgCpl + 160)))));
  }
  return s;
}

export const CLASSIFICATION_META: Record<
  Classification,
  { icon: string; label: string; color: string }
> = {
  brilliant: { icon: "!!", label: "Brilliant", color: "#1baca6" },
  great: { icon: "!", label: "Great move", color: "#5c8bb0" },
  best: { icon: "★", label: "Best move", color: "#7fa650" },
  good: { icon: "✓", label: "Good", color: "#9cb56d" },
  book: { icon: "📖", label: "Book", color: "#a88b5c" },
  inaccuracy: { icon: "?!", label: "Inaccuracy", color: "#f0c15a" },
  mistake: { icon: "?", label: "Mistake", color: "#e89b4a" },
  blunder: { icon: "??", label: "Blunder", color: "#ca5454" },
  miss: { icon: "Miss", label: "Missed win", color: "#b058a0" },
  forced: { icon: "—", label: "Forced", color: "#999999" },
};
