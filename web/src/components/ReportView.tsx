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
    sessions?: number;
  };
  red_flags?: Record<string, Finding[]>;
  healthy?: Record<string, Finding[]>;
  stat_signals?: unknown[];
  summary?: string | null;
};

function prettyPattern(p: string): string {
  const s = p.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function fmtMinutes(m: number | null | undefined): string {
  if (m === null || m === undefined) return "-";
  if (m < 60) return `${Math.round(m)} min`;
  return `${(m / 60).toFixed(1)} hr`;
}

function fmtDate(ts?: string): string {
  return ts ? ts.slice(0, 10) : "?";
}

const SEVERITY_STYLE: Record<string, string> = {
  high: "bg-red-100 text-red-800",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-gray-100 text-gray-700",
};

function FindingCard({ f }: { f: Finding }) {
  return (
    <div className="rounded border p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded bg-black px-2 py-0.5 font-medium text-white">{f.who}</span>
        {f.severity && (
          <span className={`rounded px-2 py-0.5 ${SEVERITY_STYLE[f.severity] ?? SEVERITY_STYLE.low}`}>
            {f.severity}
          </span>
        )}
        {f.date && <span className="text-gray-500">{f.date}</span>}
      </div>
      {f.quotes.map((q, i) => (
        <blockquote key={i} className="mb-1 border-l-4 border-gray-300 pl-3 text-sm italic">
          &ldquo;{q}&rdquo;
        </blockquote>
      ))}
      {f.explanation && <p className="mt-2 text-sm text-gray-700">{f.explanation}</p>}
    </div>
  );
}

function FindingGroups({ groups }: { groups: Record<string, Finding[]> }) {
  const entries = Object.entries(groups).filter(([, list]) => list.length > 0);
  if (entries.length === 0) return <p className="text-sm text-gray-500">None found.</p>;
  return (
    <div className="flex flex-col gap-6">
      {entries.map(([pattern, list]) => (
        <div key={pattern}>
          <h4 className="mb-2 font-medium">
            {prettyPattern(pattern)} <span className="text-gray-500">({list.length})</span>
          </h4>
          <div className="flex flex-col gap-3">
            {list.map((f, i) => (
              <FindingCard key={i} f={f} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function signalText(s: unknown): string {
  if (s && typeof s === "object") {
    const o = s as Record<string, unknown>;
    const parts = [o.who, o.pattern ? prettyPattern(String(o.pattern)) : null, o.explanation]
      .filter(Boolean)
      .map(String);
    return parts.length ? parts.join(" - ") : JSON.stringify(s);
  }
  return String(s);
}

export default function ReportView({
  report,
  label,
}: {
  report: Report;
  label: string;
}) {
  const you = report.stats.per_side.You;
  const them = report.stats.per_side.Them;
  const rows: [string, string, string][] = [
    ["Messages sent", String(you.messages), String(them.messages)],
    ["Started conversations", `${you.initiated_pct}%`, `${them.initiated_pct}%`],
    ["Median reply time", fmtMinutes(you.median_reply_min), fmtMinutes(them.median_reply_min)],
    ["Avg message length", `${you.avg_msg_len} chars`, `${them.avg_msg_len} chars`],
    ["Questions asked", String(you.questions), String(them.questions)],
  ];

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h2 className="text-2xl font-bold">{label}</h2>
        <p className="text-sm text-gray-500">
          {fmtDate(report.stats.first_ts)} to {fmtDate(report.stats.last_ts)} -{" "}
          {report.stats.total_messages ?? "?"} messages
        </p>
        <p className="mt-2 text-sm text-gray-600">
          These are patterns in the messages, not verdicts about anyone&apos;s character.
          Both sides are analyzed.
        </p>
      </section>

      {report.summary && (
        <section>
          <h3 className="mb-2 text-lg font-semibold">Summary</h3>
          <p className="text-sm leading-6">{report.summary}</p>
        </section>
      )}

      <section>
        <h3 className="mb-2 text-lg font-semibold">Stats</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2"></th>
              <th className="py-2">You</th>
              <th className="py-2">Them</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, y, t]) => (
              <tr key={name} className="border-b">
                <td className="py-2 text-gray-600">{name}</td>
                <td className="py-2 font-medium">{y}</td>
                <td className="py-2 font-medium">{t}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {report.stat_signals && report.stat_signals.length > 0 && (
          <ul className="mt-3 list-disc pl-5 text-sm">
            {report.stat_signals.map((s, i) => (
              <li key={i}>{signalText(s)}</li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="mb-3 text-lg font-semibold">Red flags</h3>
        <FindingGroups groups={report.red_flags ?? {}} />
      </section>

      <section>
        <h3 className="mb-3 text-lg font-semibold">Healthy signals</h3>
        <FindingGroups groups={report.healthy ?? {}} />
      </section>
    </div>
  );
}
