"use client";

import { Table2 } from "lucide-react";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { cn, formatShortDate } from "@/lib/utils";

const AXIS = { fontSize: 12, fill: "var(--muted-foreground)" };

type TooltipLike = { active?: boolean; payload?: readonly { value?: unknown }[]; label?: unknown };

function ChartTooltip({
  active,
  payload,
  label,
  unit,
  labelFormatter,
}: TooltipLike & { unit: string; labelFormatter?: (label: string) => string }) {
  if (!active || !payload?.length) return null;
  const value = payload[0].value;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-sm shadow-md">
      <p className="font-semibold tabular">
        {typeof value === "number" ? value.toLocaleString("fr-FR") : String(value ?? "")} {unit}
      </p>
      <p className="text-xs text-muted-foreground">{labelFormatter ? labelFormatter(String(label)) : String(label ?? "")}</p>
    </div>
  );
}

const pick = ({ active, payload, label }: TooltipLike): TooltipLike => ({ active, payload, label });

function DataToggle({ rows, headers }: { rows: (string | number)[][]; headers: [string, string] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2">
      <button className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Table2 className="size-3.5" /> {open ? "Masquer les données" : "Afficher les données"}
      </button>
      {open ? (
        <table className="mt-2 w-full text-xs">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="py-1 font-medium">{headers[0]}</th>
              <th className="py-1 text-right font-medium">{headers[1]}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b last:border-0">
                <td className="py-1">{r[0]}</td>
                <td className="py-1 text-right tabular">{r[1]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}

/** Minutes de formation par jour (une seule série : pas de légende). */
export function ActivityChart({ data, height = 200 }: { data: { date: string; minutes: number }[]; height?: number }) {
  return (
    <div>
      <div style={{ height }} role="img" aria-label="Minutes de formation par jour sur les 14 derniers jours">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: -12, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="date" tickFormatter={formatShortDate} tick={AXIS} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
            <YAxis tick={AXIS} axisLine={false} tickLine={false} allowDecimals={false} width={40} />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              content={(props: TooltipLike) => <ChartTooltip {...pick(props)} unit="min" labelFormatter={(l) => formatShortDate(l)} />}
            />
            <Bar dataKey="minutes" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataToggle headers={["Jour", "Minutes"]} rows={data.map((d) => [formatShortDate(d.date), d.minutes])} />
    </div>
  );
}

/** Scores successifs aux évaluations finales, avec la ligne du seuil de validation. */
export function ScoreTrendChart({
  data,
  threshold,
  height = 200,
}: {
  data: { label: string; score: number; date: string }[];
  threshold: number;
  height?: number;
}) {
  const points = data.map((d, i) => ({ ...d, attempt: i + 1, name: `${d.label}, tentative ${i + 1}` }));
  return (
    <div>
      <div style={{ height }} role="img" aria-label={`Scores aux évaluations finales, seuil de ${threshold} %`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 12, right: 64, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="attempt" tick={AXIS} axisLine={false} tickLine={false} padding={{ left: 16, right: 16 }} />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={AXIS} axisLine={false} tickLine={false} width={52} tickFormatter={(v: number) => `${v} %`} />
            <ReferenceLine
              y={threshold}
              stroke="var(--muted-foreground)"
              strokeDasharray="6 4"
              strokeWidth={1.5}
              label={{ value: `Seuil ${threshold} %`, position: "right", fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <Tooltip
              cursor={{ stroke: "var(--border)" }}
              content={(props: TooltipLike) => (
                <ChartTooltip {...pick(props)} unit="%" labelFormatter={(l) => points.find((p) => String(p.attempt) === l)?.name ?? l} />
              )}
            />
            <Line
              type="linear"
              dataKey="score"
              stroke="var(--chart-1)"
              strokeWidth={2}
              isAnimationActive={false}
              dot={{ r: 4, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 }}
              activeDot={{ r: 6, stroke: "var(--card)", strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-center text-xs text-muted-foreground">Tentatives, dans l'ordre chronologique</p>
      <DataToggle headers={["Évaluation", "Score (%)"]} rows={points.map((p) => [p.name, p.score])} />
    </div>
  );
}

/** Histogramme simple (une série). */
export function DistributionChart({ data, height = 200 }: { data: { range: string; count: number }[]; height?: number }) {
  return (
    <div>
      <div style={{ height }} role="img" aria-label="Répartition des scores aux évaluations finales">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: -12, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="range" tick={AXIS} axisLine={false} tickLine={false} tickFormatter={(v: string) => `${v} %`} />
            <YAxis tick={AXIS} axisLine={false} tickLine={false} allowDecimals={false} width={40} />
            <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={(props: TooltipLike) => <ChartTooltip {...pick(props)} unit="tentatives" labelFormatter={(l) => `Scores ${l} %`} />} />
            <Bar dataKey="count" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataToggle headers={["Tranche de score", "Tentatives"]} rows={data.map((d) => [`${d.range} %`, d.count])} />
    </div>
  );
}

export function StatTile({ label, value, caption, className }: { label: string; value: string; caption?: string; className?: string }) {
  return (
    <div className={cn("rounded-lg border bg-card p-4", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-h3 font-semibold">{value}</p>
      {caption ? <p className="mt-0.5 text-xs text-muted-foreground">{caption}</p> : null}
    </div>
  );
}
