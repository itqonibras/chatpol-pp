"use client";

import { useState } from "react";
import { Check, Lock, RotateCw } from "lucide-react";
import { TopNav } from "@/components/top-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { SpinResultItem, ViolationRecord } from "@/lib/violations";
import { cn } from "@/lib/utils";

const SLICE_COLORS = [
  "#4a1824",
  "#2e1119",
  "#612232",
  "#3c1721",
  "#542718",
  "#261017",
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function slicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

function shortLabel(text: string) {
  return text.length > 24 ? `${text.slice(0, 22)}...` : text;
}

export function SpinWheelPage({
  scopeName,
  complianceEnabled,
  punishmentEnabled,
  punishments,
  initialRecords,
  authQuery,
  isDemo,
  isAdmin = false,
}: {
  scopeName: string;
  complianceEnabled: boolean;
  punishmentEnabled: boolean;
  punishments: string[];
  initialRecords: ViolationRecord[];
  authQuery: string;
  isDemo: boolean;
  isAdmin?: boolean;
}) {
  const [records, setRecords] = useState<ViolationRecord[]>(initialRecords);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [latestResults, setLatestResults] = useState<SpinResultItem[] | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const featureActive = complianceEnabled && punishmentEnabled;

  // Latest violation period in the group
  const latestPeriodStart = records[0]?.periodStart ?? null;
  const latestPeriodLabel = records[0]?.periodLabel ?? null;
  const latestPeriodViolators = latestPeriodStart
    ? records.filter((r) => r.periodStart === latestPeriodStart)
    : [];
  const latestPeriodAlreadySpun =
    latestPeriodViolators.length > 0 &&
    latestPeriodViolators.some((r) => Boolean(r.punishmentText));

  const assignedRecords = records.filter((r) => Boolean(r.punishmentText));
  const pendingAssigned = assignedRecords.filter((r) => r.status === "pending");

  const sliceCount = Math.max(1, punishments.length);
  const sliceAngle = 360 / sliceCount;
  const canSpin =
    featureActive &&
    !spinning &&
    latestPeriodViolators.length > 0 &&
    !latestPeriodAlreadySpun &&
    punishments.length > 0;

  async function handleSpinAll() {
    if (!canSpin || !latestPeriodStart) return;
    setStatusMessage("Mengacak dan mengunci vonis...");
    setSpinning(true);
    setRotation((prev) => prev + 5 * 360 + Math.floor(Math.random() * 360));

    if (isDemo) {
      const demoResults: SpinResultItem[] = latestPeriodViolators.map((v) => ({
        userHash: v.userHash,
        name: v.name,
        punishmentText:
          punishments[Math.floor(Math.random() * punishments.length)],
      }));
      window.setTimeout(() => {
        setSpinning(false);
        setLatestResults(demoResults);
        setRecords((prev) =>
          prev.map((item) => {
            const matched = demoResults.find(
              (r) =>
                item.periodStart === latestPeriodStart &&
                r.userHash === item.userHash,
            );
            return matched
              ? { ...item, punishmentText: matched.punishmentText, status: "pending" }
              : item;
          }),
        );
        setStatusMessage("Vonis terkunci (mode demo).");
      }, 3200);
      return;
    }

    try {
      const res = await fetch(`/api/group/violations${authQuery}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periodStart: latestPeriodStart }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        reason?: string;
        results?: SpinResultItem[];
        records?: ViolationRecord[];
      };

      if (!res.ok || !data.ok) {
        setSpinning(false);
        setStatusMessage(
          data.reason === "already_spun"
            ? "Hukuman untuk periode ini sudah pernah dijatuhkan."
            : "Tidak dapat memutar hukuman saat ini.",
        );
        return;
      }

      window.setTimeout(() => {
        setSpinning(false);
        setLatestResults(data.results ?? null);
        if (data.records) setRecords(data.records);
        setStatusMessage(
          "Vonis sudah terkunci dan pengumuman dikirim ke grup LINE.",
        );
      }, 3200);
    } catch {
      setSpinning(false);
      setStatusMessage("Gagal memproses spin. Coba lagi.");
    }
  }

  async function handleResetPeriod() {
    if (!isAdmin || !latestPeriodStart || resetting) return;
    setResetting(true);
    setStatusMessage(null);
    if (isDemo) {
      setRecords((prev) =>
        prev.map((item) =>
          item.periodStart === latestPeriodStart
            ? { ...item, punishmentText: null, status: "pending", assignedAt: null, completedAt: null }
            : item,
        ),
      );
      setLatestResults(null);
      setResetting(false);
      setStatusMessage("Vonis periode ini direset (mode demo).");
      return;
    }
    try {
      const res = await fetch(`/api/group/violations${authQuery}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periodStart: latestPeriodStart }),
      });
      const data = (await res.json()) as { ok?: boolean; records?: ViolationRecord[] };
      if (!res.ok || !data.ok) {
        setStatusMessage("Gagal mereset vonis periode ini.");
      } else {
        if (data.records) setRecords(data.records);
        setLatestResults(null);
        setStatusMessage("Vonis periode ini direset. Roda siap diputar ulang.");
      }
    } catch {
      setStatusMessage("Gagal mereset vonis. Coba lagi.");
    } finally {
      setResetting(false);
    }
  }

  async function handleToggleStatus(record: ViolationRecord) {
    const nextStatus = record.status === "done" ? "pending" : "done";
    if (isDemo) {
      setRecords((prev) =>
        prev.map((item) =>
          item.periodStart === record.periodStart &&
          item.userHash === record.userHash
            ? { ...item, status: nextStatus }
            : item,
        ),
      );
      return;
    }

    try {
      const res = await fetch(`/api/group/violations${authQuery}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodStart: record.periodStart,
          userHash: record.userHash,
          status: nextStatus,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { records?: ViolationRecord[] };
      if (data.records) setRecords(data.records);
    } catch {
      // Ignore transient failure
    }
  }

  return (
    <>
      <TopNav active="spin" authQuery={authQuery} showSpin={featureActive} />
      <main className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-6 px-4 pt-18 pb-6 sm:px-6">
        <header>
          <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
            Spin Wheel Hukuman
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{scopeName}</p>
        </header>

      {!featureActive ? (
        <Card className="border-border/70 bg-card">
          <CardHeader>
            <CardTitle className="font-heading text-lg">
              Sistem Hukuman Nonaktif
            </CardTitle>
            <CardDescription>
              {!complianceEnabled
                ? "Batas minimal pesan sedang dimatikan, sehingga sistem hukuman otomatis nonaktif."
                : "Sistem hukuman sedang dimatikan untuk grup ini. Aktifkan kembali di halaman Pengaturan."}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: 1-Click Spin Wheel for All Violators */}
          <Card className="border-border/70 bg-card lg:col-span-7">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-heading text-lg">
                  Roda Sidang {latestPeriodLabel ? `(${latestPeriodLabel})` : ""}
                </CardTitle>
                {latestPeriodAlreadySpun ? (
                  <Badge variant="secondary" className="gap-1">
                    <Lock className="size-3" aria-hidden="true" />
                    Sudah divonis
                  </Badge>
                ) : null}
              </div>
              <CardDescription>
                Sekali tekan langsung mengacak dan mengunci hukuman masing-masing
                untuk semua pelanggar periode ini. Jika tidak ditekan, tidak ada
                hukuman yang jatuh.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col items-center gap-5">
              {/* SVG Wheel */}
              <div className="relative flex items-center justify-center py-2">
                <div
                  aria-hidden="true"
                  className="absolute -top-1 left-1/2 z-20 -translate-x-1/2"
                >
                  <svg width="26" height="22" viewBox="0 0 26 22">
                    <path d="M13 22L2 2H24L13 22Z" fill="#E0B45A" />
                  </svg>
                </div>

                <svg
                  viewBox="0 0 320 320"
                  className={cn(
                    "size-72 sm:size-80",
                    (!canSpin && !spinning) && "opacity-60",
                  )}
                  role="img"
                  aria-label="Roda spin hukuman"
                >
                  <g
                    style={{
                      transform: `rotate(${rotation}deg)`,
                      transformOrigin: "160px 160px",
                      transition: spinning
                        ? "transform 3.2s cubic-bezier(0.16, 1, 0.3, 1)"
                        : "none",
                    }}
                  >
                    {punishments.map((label, index) => {
                      const start = index * sliceAngle;
                      const end = start + sliceAngle;
                      const mid = start + sliceAngle / 2;
                      return (
                        <g key={`${index}-${label}`}>
                          <path
                            d={slicePath(160, 160, 152, start, end)}
                            fill={SLICE_COLORS[index % SLICE_COLORS.length]}
                            stroke="#15070b"
                            strokeWidth="2"
                          />
                          <text
                            x="160"
                            y="160"
                            fill="#faf3ea"
                            fontSize={sliceCount > 8 ? "9" : "10.5"}
                            fontWeight="600"
                            textAnchor="end"
                            dominantBaseline="middle"
                            transform={`rotate(${mid - 90}, 160, 160) translate(136, 0)`}
                          >
                            {shortLabel(label)}
                          </text>
                        </g>
                      );
                    })}
                    <circle cx="160" cy="160" r="22" fill="#E0B45A" />
                    <circle cx="160" cy="160" r="10" fill="#15070b" />
                  </g>
                </svg>
              </div>

              <Button
                type="button"
                onClick={handleSpinAll}
                disabled={!canSpin}
                className="min-h-11 min-w-52 gap-2"
              >
                {latestPeriodAlreadySpun ? (
                  <>
                    <Lock className="size-4" aria-hidden="true" />
                    Hukuman Periode Ini Sudah Dijatuhkan
                  </>
                ) : latestPeriodViolators.length === 0 ? (
                  "Tidak Ada Pelanggar Minggu Lalu"
                ) : (
                  <>
                    <RotateCw
                      className={cn("size-4", spinning && "animate-spin")}
                      aria-hidden="true"
                    />
                    {spinning
                      ? "Mengacak vonis..."
                      : `Berikan Hukuman (${latestPeriodViolators.length} pelanggar)`}
                  </>
                )}
              </Button>

              {isAdmin && latestPeriodAlreadySpun && latestPeriodStart ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetPeriod}
                  disabled={resetting || spinning}
                >
                  {resetting ? "Mereset..." : "Reset Vonis Periode Ini"}
                </Button>
              ) : null}

              {latestResults && latestResults.length > 0 ? (
                <div className="w-full space-y-2 rounded-xl border border-primary/40 bg-background p-4">
                  <p className="text-xs font-semibold text-primary">
                    Hasil Vonis Terkunci
                  </p>
                  <ul className="space-y-1.5 text-sm">
                    {latestResults.map((item) => (
                      <li key={item.userHash} className="text-foreground">
                        <span className="font-semibold">{item.name}:</span>{" "}
                        <span className="text-muted-foreground">
                          {item.punishmentText}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {statusMessage ? (
                <p className="text-xs text-muted-foreground" role="status">
                  {statusMessage}
                </p>
              ) : null}
            </CardContent>
          </Card>

          {/* Right: Active Punishment Ledger (only spun punishments) */}
          <Card className="border-border/70 bg-card lg:col-span-5">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-heading text-lg">
                  Daftar Tunggu Hukuman
                </CardTitle>
                <Badge variant="secondary" className="tabular-nums">
                  {pendingAssigned.length} belum lunas
                </Badge>
              </div>
              <CardDescription>
                Hanya menampilkan vonis yang sudah dijatuhkan lewat tombol
                Berikan Hukuman.
              </CardDescription>
            </CardHeader>

            <Separator />

            <CardContent className="pt-4">
              {assignedRecords.length > 0 ? (
                <ul className="space-y-3">
                  {assignedRecords.map((record) => {
                    const isDone = record.status === "done";
                    return (
                      <li
                        key={`${record.periodStart}-${record.userHash}`}
                        className="flex flex-col gap-2 rounded-lg bg-background/70 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {record.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {record.periodLabel} · {record.messageCount}/
                              {record.minimumRequired} pesan
                            </p>
                          </div>
                          <Badge variant={isDone ? "secondary" : "outline"}>
                            {isDone ? "Lunas" : "Belum"}
                          </Badge>
                        </div>

                        <p className="text-xs text-foreground/90">
                          {record.punishmentText}
                        </p>

                        <Button
                          type="button"
                          size="sm"
                          variant={isDone ? "ghost" : "outline"}
                          onClick={() => handleToggleStatus(record)}
                          className="h-9 self-end gap-1.5 text-xs"
                        >
                          <Check className="size-3.5" aria-hidden="true" />
                          {isDone ? "Batalkan Lunas" : "Tandai Lunas"}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Belum ada hukuman yang dijatuhkan di grup ini.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
      </main>
    </>
  );
}
