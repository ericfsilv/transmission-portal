/* ═══════════════════════════════════════════════════════════════
   AMAZON LEO — small summary card on the home page (GET /api/leo/summary).
   All fine → one green line. Otherwise: which circuit is down/degraded,
   for how long, and the segment the Zabbix alarm names.
   Click → the Amazon Leo dashboard.
   ═══════════════════════════════════════════════════════════════ */
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IconAlertTriangle, IconChevronRight, IconCircleCheck, IconRouteOff } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { fmtDuration, useNow } from "@/hooks/use-now";

type LeoCircuit = {
  id: string;
  site: string;
  place: string;
  pop: string;
  state: "ok" | "warn" | "down";
  since: string | null;
  segment: string | null;
  cities: string | null;
  problem: string | null;
  rx: number | null;
  rxLoss: boolean;
};
type LeoSummary = { generatedAt: string; monitoring: boolean; circuits: LeoCircuit[] };

const REFRESH_MS = 20_000;
const card =
  "rounded-2xl border border-black/[.07] bg-white shadow-[0_1px_3px_rgba(0,0,0,.04),0_4px_16px_rgba(0,0,0,.05)] dark:border-white/[.08] dark:bg-[#1c1c1e] dark:shadow-none";
const muted = "text-[#6e6e73] dark:text-[#8e8e93]";
const strong = "text-[#1d1d1f] dark:text-[#f5f5f7]";
const DOT = {
  ok: "bg-[#16a34a] dark:bg-[#30d158]",
  warn: "bg-[#ea580c] dark:bg-[#ff9f0a]",
  down: "bg-[#dc2626] dark:bg-[#ff453a]",
};

function useLeoSummary() {
  const [data, setData] = useState<LeoSummary | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/leo/summary", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: LeoSummary) => {
          if (!alive) return;
          setData(d);
          setError(false);
        })
        .catch(() => alive && setError(true));
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return { data, error };
}

export function LeoSummaryCard() {
  const { data, error } = useLeoSummary();
  const now = useNow(30_000);
  const go = () => {
    location.hash = "#/amazon-leo/dashboard";
  };

  if (!data) {
    return (
      <div className={cn(card, "p-3.5 text-xs", muted)}>
        {error ? "Amazon Leo: API indisponível" : <div className="h-10 animate-pulse rounded-lg bg-black/[.04] dark:bg-white/[.05]" />}
      </div>
    );
  }

  /* SP4 before RJ2, as on the dashboard */
  const order = [...new Set(data.circuits.map((c) => c.site))];   /* sites in the server's order */
  const cs = [...data.circuits].sort((a, b) => order.indexOf(a.site) - order.indexOf(b.site) || b.pop.localeCompare(a.pop));
  const down = cs.filter((c) => c.state === "down");
  const warn = cs.filter((c) => c.state === "warn");
  /* one entry per problem: a site-level alarm hitting both circuits shows once ("SP4 + RJ2") */
  const bad: (LeoCircuit & { pops: string[] })[] = [];
  for (const c of [...down, ...warn]) {
    const same = bad.find((x) => x.site === c.site && x.state === c.state && x.problem === c.problem && x.rxLoss === c.rxLoss);
    if (same) same.pops.push(c.pop);
    else bad.push({ ...c, pops: [c.pop] });
  }
  const sites = [...new Set(cs.map((c) => c.site))];
  const isolated = sites.filter((s) => cs.filter((c) => c.site === s).every((c) => c.state === "down"));
  const tone = down.length ? "down" : warn.length ? "warn" : "ok";
  const headline = isolated.length
    ? `${isolated.join(", ")} sem nenhum circuito`
    : down.length
      ? `${down.length} ${down.length === 1 ? "circuito fora" : "circuitos fora"}`
      : warn.length
        ? `${warn.length} ${warn.length === 1 ? "circuito com alerta" : "circuitos com alerta"}`
        : `Todos os ${cs.length} circuitos OK`;
  const sub = !data.monitoring
    ? "Aguardando dados do Zabbix"
    : down.length && warn.length
      ? `+ ${warn.length} com alerta`
      : "Zabbix + Rx NMS";

  return (
    <button
      type="button"
      onClick={go}
      title="Abrir o dashboard Amazon Leo"
      className={cn(
        card,
        "group block w-full p-3.5 text-left [font-family:inherit] transition-shadow hover:shadow-[0_6px_24px_rgba(0,0,0,.1)]",
        tone === "down" && "border-[#dc2626]/35 dark:border-[#ff453a]/40",
        tone === "warn" && "border-[#ea580c]/30 dark:border-[#ff9f0a]/35",
      )}
    >
      {/* ── headline ── */}
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl [&>svg]:h-[18px] [&>svg]:w-[18px]",
            tone === "ok" && "bg-[#16a34a]/10 text-[#16a34a] dark:bg-[#30d158]/15 dark:text-[#30d158]",
            tone === "warn" && "bg-[#ea580c]/10 text-[#ea580c] dark:bg-[#ff9f0a]/15 dark:text-[#ffb340]",
            tone === "down" && "bg-[#dc2626]/10 text-[#dc2626] dark:bg-[#ff453a]/15 dark:text-[#ff6b61]",
          )}
        >
          {tone === "ok" ? <IconCircleCheck /> : tone === "down" ? <IconRouteOff /> : <IconAlertTriangle />}
        </span>
        <div className="min-w-0 flex-1">
          <div className={cn("text-[13px] leading-tight font-semibold", strong)}>{headline}</div>
          <div className={cn("text-[11px]", muted)}>{sub}</div>
        </div>
        <IconChevronRight className={cn("h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5", muted)} />
      </div>

      {/* ── one line per site: its circuits as dots ── */}
      <div className="mt-2.5 grid gap-1">
        {sites.map((s) => {
          const sc = cs.filter((c) => c.site === s);
          return (
            <div key={s} className="flex items-center gap-2 text-[11px]">
              <b className={cn("font-semibold tabular-nums", strong)}>{s}</b>
              <span className={cn("min-w-0 flex-1 truncate", muted)}>{sc[0]?.place}</span>
              {sc.map((c) => (
                <span key={c.id} className="inline-flex items-center gap-1" title={`${c.id} · ${c.pop}`}>
                  <span className={cn("h-1.5 w-1.5 rounded-full", DOT[c.state])} />
                  <span className={muted}>{c.pop}</span>
                </span>
              ))}
            </div>
          );
        })}
      </div>

      {/* ── what's wrong, circuit by circuit ── */}
      <AnimatePresence initial={false}>
        {bad.map((c) => (
          <motion.div
            key={c.id + c.state}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div
              className={cn(
                "mt-2 rounded-xl border-l-[3px] px-2.5 py-2 text-[11px] leading-snug",
                c.state === "down"
                  ? "border-[#dc2626] bg-[#dc2626]/[.06] dark:border-[#ff453a] dark:bg-[#ff453a]/10"
                  : "border-[#ea580c] bg-[#ea580c]/[.06] dark:border-[#ff9f0a] dark:bg-[#ff9f0a]/10",
              )}
            >
              <div className="flex items-baseline gap-1.5">
                <b className={strong}>
                  {c.site} · {c.pops.join(" + ")}
                </b>
                <span className={cn("font-semibold", c.state === "down" ? "text-[#dc2626] dark:text-[#ff6b61]" : "text-[#ea580c] dark:text-[#ffb340]")}>
                  {c.state === "down" ? "fora" : c.rxLoss && !c.problem ? "sem Rx" : "alerta"}
                </span>
                {c.since && <span className={cn("ml-auto shrink-0 tabular-nums", muted)}>{fmtDuration(now - Date.parse(c.since))}</span>}
              </div>
              {c.pops.length === 1 && <div className={cn("truncate font-mono text-[10px]", muted)}>{c.id}</div>}
              {c.segment ? (
                <div className={cn("mt-0.5", strong)}>
                  Trecho <b className="font-mono">{c.segment}</b>
                  {c.cities && <div className={muted}>{c.cities}</div>}
                </div>
              ) : c.problem ? (
                <div className={cn("mt-0.5 line-clamp-2", muted)} title={c.problem}>
                  {c.problem}
                </div>
              ) : c.rxLoss ? (
                <div className={cn("mt-0.5", muted)}>Porta do transponder sem sinal óptico</div>
              ) : null}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </button>
  );
}
