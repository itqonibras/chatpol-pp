"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import type { DashboardStats } from "@/lib/stats";
import { cn } from "@/lib/utils";

const COMPLIANCE_PAGE_SIZE = 5;

const chartConfig = {
  value: {
    label: "Pesan",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

export function AnalyticsSection({ stats }: { stats: DashboardStats }) {
  const router = useRouter();
  const [page, setPage] = useState(0);

  const pendingMembers = stats.members.filter(
    (member) => member.status === "pending",
  );
  const observationMembers = stats.members.filter(
    (member) => member.status === "exempt",
  );
  const listMembers = stats.enforced ? pendingMembers : observationMembers;
  const totalPages = Math.max(
    1,
    Math.ceil(listMembers.length / COMPLIANCE_PAGE_SIZE),
  );
  const safePage = Math.min(page, totalPages - 1);
  const visibleMembers = listMembers.slice(
    safePage * COMPLIANCE_PAGE_SIZE,
    (safePage + 1) * COMPLIANCE_PAGE_SIZE,
  );

  const selectedWeekLabel =
    stats.availableWeeks.find((w) => w.key === stats.selectedWeekKey)?.label ??
    stats.range;

  const deltaText =
    stats.change === null
      ? "Belum ada pembanding minggu sebelumnya"
      : `${stats.change >= 0 ? "+" : ""}${stats.change}% dibanding minggu sebelumnya`;

  function handleWeekChange(value: string | null) {
    if (!value) return;
    setPage(0);
    const currentKey = stats.availableWeeks[0]?.key;
    const target =
      value === currentKey
        ? "/#analitik"
        : `/?week=${encodeURIComponent(value)}#analitik`;
    router.push(target, { scroll: false });
  }

  return (
    <section
      id="analitik"
      aria-labelledby="analytics-title"
      className="flex min-h-dvh flex-col border-t border-border bg-background lg:h-dvh lg:overflow-hidden"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6 lg:min-h-0 lg:py-6">
        {/* Section Header + Week Selector */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">
              {stats.range} · {stats.isCurrentWeek ? `Sisa waktu ${stats.countdown}` : stats.countdown}
            </p>
            <h2
              id="analytics-title"
              className="mt-0.5 font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
            >
              {stats.isCurrentWeek ? "Analitik Minggu Ini" : "Laporan Mingguan"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={stats.isCurrentWeek ? "secondary" : "outline"}>
              {stats.isCurrentWeek ? "Real-time" : "Arsip"}
            </Badge>

            <Select
              value={stats.selectedWeekKey}
              onValueChange={handleWeekChange}
            >
              <SelectTrigger
                aria-label="Pilih periode minggu"
                className="min-h-10 min-w-52 bg-card"
              >
                <SelectValue placeholder="Pilih minggu">
                  {selectedWeekLabel}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                {stats.availableWeeks.map((week) => (
                  <SelectItem key={week.key} value={week.key}>
                    {week.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <a
              href="#podium"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "min-h-10 gap-1.5",
              )}
            >
              <ChevronUp className="size-3.5" aria-hidden="true" />
              Podium
            </a>
          </div>
        </header>

        {/* Summary Row: 3 Cards from Real Data */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardDescription>Total Pesan</CardDescription>
              <CardTitle className="font-heading text-3xl tabular-nums">
                {stats.total}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-muted-foreground">
              {deltaText}
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardDescription>
                Kepatuhan (Target {stats.minimum} pesan)
              </CardDescription>
              <CardTitle className="font-heading text-3xl tabular-nums">
                {stats.safeCount} aman
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-muted-foreground">
              {stats.enforced
                ? `${stats.pendingCount} warga belum memenuhi batas`
                : `${stats.exemptCount} warga dalam masa observasi`}
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardDescription>Hari Paling Ramai</CardDescription>
              <CardTitle className="font-heading text-3xl">
                {stats.peak.value > 0 ? stats.peak.day : "Belum ada"}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-muted-foreground">
              {stats.peak.value > 0
                ? `${stats.peak.value} pesan · ${stats.lastEventLabel}`
                : stats.lastEventLabel}
            </CardContent>
          </Card>
        </div>

        {/* Main Analytical Area: Daily Bar Chart (7 cols) + Compliance Progress List (5 cols) */}
        <div className="grid flex-1 gap-4 lg:min-h-0 lg:grid-cols-12">
          <Card className="flex flex-col border-border bg-card lg:col-span-7 lg:min-h-0">
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg">
                Aktivitas Harian (Sen–Min)
              </CardTitle>
              <CardDescription>
                Jumlah pesan per hari dalam WIB; batang emas menandai hari
                teramai.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 items-center pt-2 lg:min-h-0">
              <ChartContainer
                config={chartConfig}
                className="h-56 w-full lg:h-full lg:max-h-[300px]"
              >
                <BarChart
                  accessibilityLayer
                  data={stats.week}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="rgba(250, 243, 234, 0.1)"
                  />
                  <XAxis
                    dataKey="day"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    stroke="#D8C2C7"
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    stroke="#D8C2C7"
                  />
                  <ChartTooltip
                    cursor={{ fill: "rgba(250, 243, 234, 0.06)" }}
                    content={<ChartTooltipContent />}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {stats.week.map((entry) => {
                      const isPeak =
                        entry.value === stats.peak.value &&
                        stats.peak.value > 0;
                      return (
                        <Cell
                          key={entry.day}
                          fill={isPeak ? "var(--chart-1)" : "var(--chart-2)"}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between border-border bg-card lg:col-span-5 lg:min-h-0">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-heading text-lg">
                  {stats.enforced ? "Belum Aman" : "Progres Observasi"}
                </CardTitle>
                <Badge variant="secondary" className="tabular-nums">
                  {listMembers.length} warga
                </Badge>
              </div>
              <CardDescription>
                {stats.enforced
                  ? stats.isCurrentWeek
                    ? `Menuju batas minimal ${stats.minimum} pesan sebelum Minggu 23:59 WIB.`
                    : `Warga di bawah batas minimal ${stats.minimum} pesan pada minggu ini.`
                  : "Data dihitung, penindakan berlaku mulai periode penuh berikutnya."}
              </CardDescription>
            </CardHeader>

            <Separator />

            <CardContent className="flex-1 py-3">
              {visibleMembers.length > 0 ? (
                <ul
                  className="space-y-3.5"
                  aria-label={
                    stats.enforced
                      ? "Warga belum memenuhi target"
                      : "Progres warga dalam observasi"
                  }
                >
                  {visibleMembers.map((member) => {
                    const remaining = Math.max(0, stats.minimum - member.count);
                    const pct = Math.min(
                      100,
                      Math.round((member.count / stats.minimum) * 100),
                    );
                    return (
                      <li key={member.userHash} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="truncate font-medium text-foreground">
                            {member.name}
                          </span>
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                            {member.count}/{stats.minimum} pesan
                            {stats.enforced ? ` · kurang ${remaining}` : ""}
                          </span>
                        </div>
                        <Progress
                          value={pct}
                          aria-label={`Progres ${member.name}: ${member.count} dari ${stats.minimum} pesan`}
                        />
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="flex h-full min-h-32 flex-col items-center justify-center text-center">
                  <p className="font-medium text-foreground">
                    Semua warga sudah aman
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Tidak ada anggota yang berada di bawah {stats.minimum} pesan
                    pada minggu ini.
                  </p>
                </div>
              )}
            </CardContent>

            {listMembers.length > COMPLIANCE_PAGE_SIZE ? (
              <>
                <Separator />
                <CardFooter className="flex items-center justify-between gap-2 py-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    disabled={safePage === 0}
                    className="min-h-10 gap-1"
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                    Prev
                  </Button>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    Hal {safePage + 1} / {totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPage((p) => Math.min(totalPages - 1, p + 1))
                    }
                    disabled={safePage >= totalPages - 1}
                    className="min-h-10 gap-1"
                  >
                    Next
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Button>
                </CardFooter>
              </>
            ) : null}
          </Card>
        </div>

        {/* Footer with honest status & registry note */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
          <p>
            Chatpol PP · {stats.isDemo ? "Data demo" : "Data langsung"} · Isi
            chat tidak disimpan
          </p>
          <p>
            {!stats.registryComplete
              ? `Registry: ${stats.members.length}${
                  stats.reportedMemberCount == null
                    ? ""
                    : ` dari ${stats.reportedMemberCount}`
                } anggota terdata · `
              : ""}
            {stats.lastEventLabel}
          </p>
        </footer>
      </div>
    </section>
  );
}
