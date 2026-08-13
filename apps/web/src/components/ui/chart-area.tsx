"use client";

import { useSyncExternalStore } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { TrendingUp, Sparkles, Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface AreaChartProps {
  data: { date: string; total: number }[];
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthIdx = parseInt(parts[1], 10) - 1;
    return `${monthNames[monthIdx] || ""} ${parseInt(parts[2], 10)}`;
  }
  return dateStr;
}

const emptySubscribe = () => () => {};

export function ShadcnAreaChart({ data }: AreaChartProps) {
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  if (!isMounted) {
    return <div className="h-72 w-full bg-muted/20 animate-pulse rounded-2xl" />;
  }

  // Calculate totals and statistics
  const totalVolume = data.reduce((acc, curr) => acc + curr.total, 0);
  const avgVolume = data.length > 0 ? totalVolume / data.length : 0;
  const maxVolume = Math.max(...data.map((d) => d.total), 10);

  const chartData = data.map((item) => ({
    date: formatDate(item.date),
    revenue: item.total,
    rawDate: item.date,
  }));

  return (
    <div className="flex flex-col gap-4">
      {/* Metric Header Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border/50 pb-4">
        <div className="flex items-baseline gap-3">
          <span className="font-heading text-3xl font-black tracking-tight text-foreground">
            {formatCurrency(totalVolume)}
          </span>
          <Badge variant="emerald" className="text-xs px-2 py-0.5 font-bold flex items-center gap-1">
            <TrendingUp className="h-3 w-3" /> +18.4%
          </Badge>
          <span className="text-xs text-muted-foreground hidden sm:inline">
            vs. previous 14 days
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-muted-foreground">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 inline-block shadow-xs shadow-indigo-500/50" />
            Gross Sales
          </div>
          <div className="flex items-center gap-1.5 font-medium text-muted-foreground">
            <span className="h-2.5 w-0.5 bg-emerald-500/70 inline-block h-3 border-dashed" />
            Avg Daily ({formatCurrency(avgVolume)})
          </div>
        </div>
      </div>

      {/* Recharts Area Container */}
      <div className="h-72 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 15, right: 10, left: -15, bottom: 0 }}
          >
            <defs>
              <linearGradient id="primaryAreaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.45} />
                <stop offset="50%" stopColor="#818cf8" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
              </linearGradient>
              <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#6366f1" floodOpacity="0.3" />
              </filter>
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              className="stroke-border/40"
            />

            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              className="text-[11px] font-semibold fill-muted-foreground/80"
              dy={10}
            />

            <YAxis
              axisLine={false}
              tickLine={false}
              tickFormatter={(val) => `$${val}`}
              domain={[0, Math.ceil(maxVolume * 1.15)]}
              className="text-[11px] font-semibold fill-muted-foreground/80"
            />

            <Tooltip content={<CustomTooltip totalVolume={totalVolume} />} />

            {avgVolume > 0 && (
              <ReferenceLine
                y={avgVolume}
                stroke="#10b981"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                strokeOpacity={0.7}
              />
            )}

            <Area
              type="natural"
              dataKey="revenue"
              stroke="#6366f1"
              strokeWidth={3.5}
              fillOpacity={1}
              fill="url(#primaryAreaGradient)"
              filter="url(#shadow)"
              activeDot={{
                r: 7,
                fill: "#10b981",
                stroke: "#ffffff",
                strokeWidth: 3,
                className: "animate-pulse",
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: { date: string; revenue: number; rawDate: string } }>;
  totalVolume: number;
}

function CustomTooltip({ active, payload, totalVolume }: CustomTooltipProps) {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const share = totalVolume > 0 ? ((data.revenue / totalVolume) * 100).toFixed(1) : "0";

    return (
      <div className="rounded-2xl border border-indigo-500/30 bg-card/95 p-3.5 shadow-2xl backdrop-blur-md min-w-[170px]">
        <div className="flex items-center justify-between gap-3 text-[11px] font-semibold text-muted-foreground pb-1.5 border-b border-border/50">
          <span className="flex items-center gap-1 text-indigo-400">
            <Calendar className="h-3 w-3" /> {data.date}
          </span>
          <Badge variant="indigo" className="text-[9px] px-1.5 py-0">
            {share}% Share
          </Badge>
        </div>
        <div className="mt-2">
          <p className="font-heading text-xl font-black text-foreground">
            {formatCurrency(data.revenue)}
          </p>
          <span className="text-[10px] font-semibold text-emerald-500 inline-flex items-center gap-1 mt-0.5">
            <Sparkles className="h-3 w-3" /> Gross Daily Revenue
          </span>
        </div>
      </div>
    );
  }
  return null;
}
