import { Component, useState, type ReactNode } from "react";
import { Character } from "./Character";
import { hasSwearing } from "@/lib/profanity";
import {
  CLASSIFICATION_META,
  type AnalyzedMove,
  type GameAnalysis,
  type PlayerSummary,
} from "@/lib/chess-analysis";

type T = (s: string) => string;

export function NameGate({
  t,
  fields,
  extra,
  onStart,
  onBack,
}: {
  t: T;
  fields: { char: string; value: string; onChange: (v: string) => void; label?: string }[];
  extra?: React.ReactNode;
  onStart: () => void;
  onBack: () => void;
}) {
  const ok = fields.every((f) => f.value.trim() && !hasSwearing(f.value));
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 px-4 py-10">
      <h1 className="text-4xl font-bold text-primary-shade text-center">
        {t(fields.length > 1 ? "Choose your names" : "Choose your name")}
      </h1>
      <div className="flex flex-col gap-4 w-full max-w-sm">
        {fields.map((f, i) => (
          <label
            key={i}
            className="flex items-center gap-3 rounded-2xl bg-card border-2 border-border p-3"
          >
            <Character id={f.char} mood="happy" size={56} />
            <div className="flex-1">
              {f.label && <div className="text-sm font-bold text-muted-foreground">{f.label}</div>}
              <input
                value={f.value}
                maxLength={16}
                placeholder={t("Your name")}
                onChange={(e) => f.onChange(e.target.value)}
                className="w-full rounded-xl border-2 border-border bg-background px-3 py-2 font-semibold"
              />
              {hasSwearing(f.value) && (
                <div className="text-sm text-destructive font-semibold mt-1">
                  {t("No swearing please!")}
                </div>
              )}
            </div>
          </label>
        ))}
        {extra}
        <button
          disabled={!ok}
          onClick={onStart}
          className="btn-chunky bg-primary text-primary-foreground shadow-[0_5px_0_var(--primary-shade)] disabled:opacity-50"
        >
          {t("Start")}
        </button>
        <button onClick={onBack} className="font-display font-bold text-muted-foreground">
          ← {t("Back")}
        </button>
      </div>
    </main>
  );
}

export function MateBanner({
  t,
  loser,
  winner,
  loserChar,
  winnerChar,
  onAgain,
}: {
  t: T;
  loser: string;
  winner: string;
  loserChar: string;
  winnerChar: string;
  onAgain?: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-foreground/50 px-4 anim-pop"
      role="alertdialog"
      aria-label={t("Checkmate!")}
    >
      <div className="w-full max-w-md rounded-[2rem] bg-card border-4 border-primary p-6 text-center shadow-[0_8px_0_var(--primary-shade)]">
        <div className="text-6xl font-bold text-destructive font-display tracking-tight">
          {t("Checkmate!")}
        </div>
        <div className="mt-4 flex justify-center items-end gap-6">
          <div>
            <Character id={winnerChar} mood="happy" size={90} />
            <div className="font-bold">🏆 {winner}</div>
          </div>
          <div>
            <Character id={loserChar} mood="sad" size={70} />
            <div className="font-bold text-muted-foreground">{loser}</div>
          </div>
        </div>
        <p className="mt-3 text-xl font-bold">
          {loser} {t("is checkmated!")} {winner} {t("wins!")}
        </p>
        {onAgain && (
          <button
            onClick={onAgain}
            className="mt-5 btn-chunky bg-primary text-primary-foreground shadow-[0_5px_0_var(--primary-shade)]"
          >
            {t("Play again")}
          </button>
        )}
      </div>
    </div>
  );
}

export function CommentBox({
  t,
  onSend,
}: {
  t: T;
  onSend: (text: string) => Promise<void> | void;
}) {
  const [v, setV] = useState("");
  const [err, setErr] = useState("");
  const send = async () => {
    const x = v.trim();
    if (!x) return;
    if (hasSwearing(x)) {
      setErr(t("No swearing please!"));
      return;
    }
    setErr("");
    try {
      await onSend(x);
      setV("");
    } catch {
      setErr(t("No swearing please!"));
    }
  };
  return (
    <div className="w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex gap-2"
      >
        <input
          value={v}
          maxLength={60}
          onChange={(e) => {
            setV(e.target.value);
            setErr("");
          }}
          placeholder={t("Say something…")}
          className="flex-1 min-w-0 rounded-xl border-2 border-border bg-card px-3 py-2 text-sm font-semibold"
        />
        <button className="rounded-xl bg-secondary text-secondary-foreground px-3 font-display font-bold">
          {t("Send")}
        </button>
      </form>
      {err && <div className="text-sm text-destructive font-semibold mt-1">{err}</div>}
    </div>
  );
}

const SUMMARY_ORDER = [
  "brilliant",
  "great",
  "best",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "blunder",
  "miss",
] as const;

function SummaryBar({ t, summary, name }: { t: T; summary: PlayerSummary; name: string }) {
  return (
    <div className="rounded-2xl border-2 border-border bg-card p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="font-display font-bold">{name}</span>
        <span
          className="font-display font-bold text-lg"
          style={{
            color:
              summary.accuracy >= 90 ? "#7fa650" : summary.accuracy >= 75 ? "#f0c15a" : "#ca5454",
          }}
        >
          {summary.accuracy}% {t("accuracy")}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {SUMMARY_ORDER.map((key) => {
          const count = summary[key];
          if (count === 0) return null;
          const meta = CLASSIFICATION_META[key];
          return (
            <span
              key={key}
              title={t(meta.label)}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold text-white"
              style={{ backgroundColor: meta.color }}
            >
              {meta.icon} {count}
            </span>
          );
        })}
        {SUMMARY_ORDER.every((k) => summary[k] === 0) && (
          <span className="text-sm text-muted-foreground">{t("No moves")}</span>
        )}
      </div>
    </div>
  );
}

export function GameAnalysisPanel({
  t,
  analysis,
  whiteName,
  blackName,
}: {
  t: T;
  analysis: GameAnalysis;
  whiteName: string;
  blackName: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const rows: {
    n: number;
    white?: (typeof analysis.moves)[number];
    black?: (typeof analysis.moves)[number];
  }[] = [];
  analysis.moves.forEach((m, i) => {
    if (m.color === "w") rows.push({ n: Math.floor(i / 2) + 1, white: m });
    else rows[rows.length - 1]!.black = m;
  });

  return (
    <div className="w-full max-w-[600px] rounded-2xl border-2 border-border bg-card p-4 anim-pop">
      <button
        onClick={() => setExpanded((e) => !e)}
        className="w-full flex items-center justify-between font-display font-bold text-lg"
      >
        <span>📊 {t("Game analysis")}</span>
        <span className="text-muted-foreground">{expanded ? "▲" : "▼"}</span>
      </button>
      {expanded && (
        <div className="mt-3 flex flex-col gap-3">
          <SummaryBar t={t} summary={analysis.white} name={whiteName} />
          <SummaryBar t={t} summary={analysis.black} name={blackName} />
          <div className="max-h-64 overflow-y-auto rounded-xl border-2 border-border">
            <table className="w-full text-sm">
              <tbody>
                {rows.map((r) => (
                  <tr key={r.n} className="border-b border-border last:border-0">
                    <td className="px-3 py-1.5 font-bold text-muted-foreground w-10">{r.n}.</td>
                    {[r.white, r.black].map((m, i) => (
                      <td key={i} className="px-2 py-1.5">
                        {m ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="font-semibold">{m.san}</span>
                            <span
                              title={`${t(CLASSIFICATION_META[m.classification].label)} — ${t("Best")}: ${m.bestSan}`}
                              className="inline-flex items-center rounded px-1.5 text-xs font-bold text-white cursor-help"
                              style={{
                                backgroundColor: CLASSIFICATION_META[m.classification].color,
                              }}
                            >
                              {CLASSIFICATION_META[m.classification].icon}
                            </span>
                          </span>
                        ) : null}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {SUMMARY_ORDER.map((key) => (
              <span key={key} className="inline-flex items-center gap-1">
                <span
                  className="inline-flex items-center rounded px-1 text-[10px] font-bold text-white"
                  style={{ backgroundColor: CLASSIFICATION_META[key].color }}
                >
                  {CLASSIFICATION_META[key].icon}
                </span>
                {t(CLASSIFICATION_META[key].label)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function LiveMoveList({ t, moves }: { t: T; moves: AnalyzedMove[] }) {
  if (moves.length === 0) return null;
  const rows: { n: number; white?: AnalyzedMove; black?: AnalyzedMove }[] = [];
  moves.forEach((m, i) => {
    if (m.color === "w" || rows.length === 0) {
      const row: { n: number; white?: AnalyzedMove; black?: AnalyzedMove } = {
        n: Math.floor(i / 2) + 1,
      };
      if (m.color === "w") row.white = m;
      else row.black = m;
      rows.push(row);
    } else {
      rows[rows.length - 1]!.black = m;
    }
  });
  return (
    <div className="w-full max-w-[600px] rounded-2xl border-2 border-border bg-card p-3">
      <div className="font-display font-bold text-sm mb-2 text-muted-foreground">
        📋 {t("Moves")}
      </div>
      <div className="max-h-40 overflow-y-auto">
        <table className="w-full text-sm">
          <tbody>
            {rows.map((r) => (
              <tr key={r.n} className="border-b border-border last:border-0">
                <td className="px-2 py-1 font-bold text-muted-foreground w-8">{r.n}.</td>
                {[r.white, r.black].map((m, i) => (
                  <td key={i} className="px-2 py-1">
                    {m ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-semibold">{m.san}</span>
                        <span
                          title={`${t(CLASSIFICATION_META[m.classification].label)} — ${t("Best")}: ${m.bestSan}`}
                          className="inline-flex items-center rounded px-1.5 text-xs font-bold text-white cursor-help"
                          style={{ backgroundColor: CLASSIFICATION_META[m.classification].color }}
                        >
                          {CLASSIFICATION_META[m.classification].icon}
                        </span>
                      </span>
                    ) : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export class AnalysisErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {}
  override render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}
