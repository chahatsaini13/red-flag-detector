import type { ReactNode } from "react";
import { Butterfly, Flower, Shell } from "@/components/Stickers";

type Finding = {
  who: string;
  date?: string;
  quotes: string[];
  severity?: string;
  explanation?: string;
};

type SideStats = {
  messages: number;
  questions: number;
  avg_msg_len: number;
  initiated_pct: number;
  median_reply_min: number | null;
};

export type Report = {
  stats: {
    per_side: { You: SideStats; Them: SideStats };
    first_ts?: string;
    last_ts?: string;
    total_messages?: number;
    conversations?: number;
    messages_per_week?: Record<string, { You: number; Them: number }>;
    analyzed_window?: { from: string; to: string; capped: boolean };
  };
  red_flags?: Record<string, Finding[]>;
  healthy?: Record<string, Finding[]>;
  coverage?: { failed_batches?: number };
  summary?: string | null;
};

const YOU = "#ec5c94";
const THEM = "#35a99a";

function pretty(p: string): string {
  const s = p.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function fmtMinutes(m: number | null): string {
  if (m === null) return "-";
  return m < 60 ? `${Math.round(m)} min` : `${(m / 60).toFixed(1)} hr`;
}

const isYou = (f: Finding) => f.who.toLowerCase() === "you";

/** Fills quiet weeks with zero so gaps in the chat stay visible. */
function allWeeks(data: Record<string, { You: number; Them: number }>) {
  const keys = Object.keys(data).sort();
  if (keys.length === 0) return [];
  const out: { week: string; You: number; Them: number }[] = [];
  const end = Date.parse(keys[keys.length - 1]);
  for (let t = Date.parse(keys[0]); t <= end; t += 7 * 86_400_000) {
    const week = new Date(t).toISOString().slice(0, 10);
    out.push({ week, You: data[week]?.You ?? 0, Them: data[week]?.Them ?? 0 });
  }
  return out;
}

function Panel({ title, className = "", children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={`card min-w-0 !p-0 ${className}`}>
      <h3 className="flex items-center gap-2 rounded-t-[1.4rem] bg-blush-100 px-5 py-2 text-base font-semibold text-blush-600">
        <Flower className="h-5 w-5" />
        {title}
      </h3>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Legend() {
  return (
    <div className="mb-3 flex gap-4 text-xs font-bold">
      <span className="flex items-center gap-1">
        <i className="h-3 w-3 rounded-full" style={{ background: YOU }} /> You
      </span>
      <span className="flex items-center gap-1">
        <i className="h-3 w-3 rounded-full" style={{ background: THEM }} /> Them
      </span>
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: string | number; icon: ReactNode }) {
  return (
    <div className="card flex items-center gap-3 !p-4">
      {icon}
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-blush-600">{label}</p>
        <p className="font-display text-3xl font-semibold">{value}</p>
      </div>
    </div>
  );
}

function Donut({ title, you, them }: { title: string; you: number; them: number }) {
  const total = you + them;
  const pct = total ? Math.round((100 * you) / total) : 0;
  const fill = total ? `conic-gradient(${YOU} 0 ${pct}%, ${THEM} ${pct}% 100%)` : "#ffe4ee";
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div className="grid h-32 w-32 place-items-center rounded-full" style={{ background: fill }}>
        <div className="grid h-20 w-20 place-items-center rounded-full bg-white">
          <span className="font-display text-xl font-semibold">{total ? `${pct}%` : "-"}</span>
        </div>
      </div>
      <p className="text-sm font-bold">{title}</p>
      <p className="text-xs">
        You {total ? pct : 0}% &middot; Them {total ? 100 - pct : 0}%
      </p>
    </div>
  );
}

function Versus({ label, you, them, show }: { label: string; you: number | null; them: number | null; show: (n: number | null) => string }) {
  const max = Math.max(you ?? 0, them ?? 0) || 1;
  return (
    <div>
      <p className="mb-1 text-sm font-bold">{label}</p>
      {[
        { name: "You", value: you, color: YOU },
        { name: "Them", value: them, color: THEM },
      ].map((r) => (
        <div key={r.name} className="mb-1 flex items-center gap-2 text-xs">
          <span className="w-10">{r.name}</span>
          <div className="h-3 flex-1 rounded-full bg-blush-50">
            <div className="h-3 rounded-full" style={{ width: `${(100 * (r.value ?? 0)) / max}%`, background: r.color }} />
          </div>
          <span className="w-20 text-right font-bold">{show(r.value)}</span>
        </div>
      ))}
    </div>
  );
}

function Weekly({ data }: { data: Record<string, { You: number; Them: number }> }) {
  const weeks = allWeeks(data);
  if (weeks.length === 0) return <p className="text-sm">No weekly data.</p>;
  const max = Math.max(1, ...weeks.flatMap((w) => [w.You, w.Them]));
  return (
    <>
      <Legend />
      <p className="mb-1 text-xs">Busiest bar: {max} messages</p>
      <div className="overflow-x-auto">
        <div className="flex h-44 items-end gap-1 border-b-2 border-blush-200">
          {weeks.map((w) => (
            <div
              key={w.week}
              title={`Week of ${w.week}: You ${w.You}, Them ${w.Them}`}
              className="flex h-full min-w-3 flex-1 items-end justify-center gap-px"
            >
              <div className="w-1/2 rounded-t-full" style={{ height: `${(100 * w.You) / max}%`, background: YOU }} />
              <div className="w-1/2 rounded-t-full" style={{ height: `${(100 * w.Them) / max}%`, background: THEM }} />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1 flex justify-between text-xs">
        <span>{weeks[0].week}</span>
        <span>{weeks[weeks.length - 1].week}</span>
      </div>
    </>
  );
}

function Bar({ label, you, them, max }: { label: string; you: number; them: number; max: number }) {
  return (
    <div className="mb-3">
      <div className="mb-1 flex justify-between text-xs font-bold">
        <span>{label}</span>
        <span>
          You {you} &middot; Them {them}
        </span>
      </div>
      <div className="flex h-3 overflow-hidden rounded-full bg-blush-50">
        <div style={{ width: `${(100 * you) / max}%`, background: YOU }} />
        <div style={{ width: `${(100 * them) / max}%`, background: THEM }} />
      </div>
    </div>
  );
}

function Breakdown({ rows }: { rows: [string, Finding[]][] }) {
  if (rows.length === 0) return <p className="text-sm">None found.</p>;
  const max = Math.max(1, ...rows.map(([, list]) => list.length));
  return (
    <>
      {rows.map(([name, list]) => (
        <Bar
          key={name}
          label={pretty(name)}
          you={list.filter(isYou).length}
          them={list.filter((f) => !isYou(f)).length}
          max={max}
        />
      ))}
    </>
  );
}

const SEVERITY: Record<string, string> = {
  high: "bg-blush-600 text-white",
  medium: "bg-blush-200",
  low: "bg-sand-100",
};

function FindingGrid({ rows }: { rows: [string, Finding[]][] }) {
  if (rows.length === 0) return <p className="text-sm">None found.</p>;
  return (
    <div className="grid gap-4 @2xl:grid-cols-2">
      {rows.flatMap(([pattern, list]) =>
        list.map((f, i) => (
          <article key={`${pattern}-${i}`} className="rounded-3xl border-2 border-blush-100 bg-white p-4">
            <p className="font-display font-semibold">{pretty(pattern)}</p>
            <div className="my-2 flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-full px-3 py-0.5 text-white" style={{ background: isYou(f) ? YOU : THEM }}>
                {f.who}
              </span>
              {f.severity && (
                <span className={`rounded-full px-3 py-0.5 ${SEVERITY[f.severity] ?? SEVERITY.low}`}>{f.severity}</span>
              )}
              <span className="font-normal">{f.date}</span>
            </div>
            {f.quotes.map((q, j) => (
              <blockquote key={j} className="mb-1 rounded-2xl bg-blush-50 px-3 py-2 text-sm italic">
                &ldquo;{q}&rdquo;
              </blockquote>
            ))}
            {f.explanation && <p className="mt-2 text-sm">{f.explanation}</p>}
          </article>
        )),
      )}
    </div>
  );
}

export default function ReportView({ report, label }: { report: Report; label: string }) {
  const { stats } = report;
  const you = stats.per_side.You;
  const them = stats.per_side.Them;
  const red = Object.entries(report.red_flags ?? {}).filter(([, l]) => l.length > 0);
  const healthy = Object.entries(report.healthy ?? {}).filter(([, l]) => l.length > 0);
  const redAll = red.flatMap(([, l]) => l);
  const healthyAll = healthy.flatMap(([, l]) => l);
  const win = stats.analyzed_window;
  const plain = (n: number | null) => String(n ?? "-");

  return (
    <div className="@container flex flex-col gap-5">
      <header className="relative overflow-hidden rounded-[2rem] border-4 border-white bg-gradient-to-b from-blush-200 to-blush-50 px-6 pb-16 pt-6 shadow-lg shadow-blush-200">
        <Butterfly className="absolute right-8 top-4 w-16 rotate-12" />
        <Flower className="absolute right-32 top-10 w-10" />
        <Shell className="absolute bottom-3 right-10 z-10 w-14" />
        <p className="text-xs font-bold uppercase tracking-widest text-blush-600">Chat dashboard</p>
        <h2 className="font-display text-4xl font-semibold">{label}</h2>
        <p className="text-sm font-bold">
          {stats.first_ts?.slice(0, 10)} to {stats.last_ts?.slice(0, 10)}
        </p>
        <p className="mt-2 max-w-md text-sm">
          These are patterns in the messages, not verdicts about anyone&apos;s character. Both sides are analyzed.
        </p>
        <svg viewBox="0 0 1200 80" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-14 w-full">
          <path d="M0 35c150-40 300 40 600 5s450 25 600-10v50H0Z" fill="#9bdcd2" />
          <path d="M0 60c200 25 350-30 600-5s400 15 600-10v35H0Z" fill="#fdf0e4" />
        </svg>
      </header>

      {win?.capped && (
        <p className="card !p-4 text-sm font-bold">
          Stats cover the whole period above. Red flags and healthy signals come only from {win.from} to {win.to}.
        </p>
      )}
      {(report.coverage?.failed_batches ?? 0) > 0 && (
        <p className="card !p-4 text-sm font-bold">Some parts of the chat could not be analyzed, so findings may be incomplete.</p>
      )}

      <div className="grid grid-cols-2 gap-4 @2xl:grid-cols-4">
        <StatCard label="Messages" value={stats.total_messages ?? you.messages + them.messages} icon={<Shell className="h-10 w-10" />} />
        <StatCard label="Conversations" value={stats.conversations ?? "-"} icon={<Butterfly className="h-10 w-10" />} />
        <StatCard label="Red flags" value={redAll.length} icon={<Flower className="h-10 w-10" />} />
        <StatCard label="Healthy signals" value={healthyAll.length} icon={<Flower className="h-10 w-10 hue-rotate-[190deg]" />} />
      </div>

      <div className="grid gap-5 @4xl:grid-cols-3">
        <Panel title="Who does what">
          <div className="flex flex-wrap justify-around gap-4">
            <Donut title="Messages sent" you={you.messages} them={them.messages} />
            <Donut title="Conversations started" you={you.initiated_pct} them={them.initiated_pct} />
          </div>
        </Panel>
        <Panel title="You vs Them">
          <div className="flex flex-col gap-3">
            <Versus label="Median reply time (shorter is faster)" you={you.median_reply_min} them={them.median_reply_min} show={fmtMinutes} />
            <Versus label="Average message length (characters)" you={you.avg_msg_len} them={them.avg_msg_len} show={plain} />
            <Versus label="Messages with a question" you={you.questions} them={them.questions} show={plain} />
          </div>
        </Panel>
        <Panel title="Severity of red flags">
          <Legend />
          {["high", "medium", "low"].map((level) => {
            const list = redAll.filter((f) => f.severity === level);
            return (
              <Bar
                key={level}
                label={pretty(level)}
                you={list.filter(isYou).length}
                them={list.filter((f) => !isYou(f)).length}
                max={redAll.length || 1}
              />
            );
          })}
        </Panel>
        <Panel title="Messages per week" className="@4xl:col-span-3">
          <Weekly data={stats.messages_per_week ?? {}} />
        </Panel>
      </div>

      <div className="grid gap-5 @2xl:grid-cols-2">
        <Panel title="Red flags by pattern">
          <Legend />
          <Breakdown rows={red} />
        </Panel>
        <Panel title="Healthy signals by pattern">
          <Legend />
          <Breakdown rows={healthy} />
        </Panel>
      </div>

      {report.summary && (
        <Panel title="Summary">
          <p className="text-sm leading-7">{report.summary}</p>
        </Panel>
      )}
      <Panel title="Red flags, with quotes">
        <FindingGrid rows={red} />
      </Panel>
      <Panel title="Healthy signals, with quotes">
        <FindingGrid rows={healthy} />
      </Panel>
    </div>
  );
}

