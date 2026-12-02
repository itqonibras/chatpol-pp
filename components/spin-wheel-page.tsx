"use client";

import { useState } from "react";
import { ArrowLeft, Check, RotateCw, Settings } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import type { ViolationRecord } from "@/lib/violations";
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
  punishmentEnabled,
  punishments,
  initialRecords,
  authQuery,
  isDemo,
}: {
  scopeName: string;
  punishmentEnabled: boolean;
  punishments: string[];
  initialRecords: ViolationRecord[];
  authQuery: string;
  isDemo: boolean;
}) {
  const [records, setRecords] = useState<ViolationRecord[]>(initialRecords);
  const pendingRecords = records.filter((r) => r.status === "pending");
  const [selectedKey, setSelectedKey] = useState<string>(
    pendingRecords[0] ? `${pendingRecords[0].periodStart}|${pendingRecords[0].userHash}` : "",
  );
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const selectedRecord = records.find(
    (r) => `${r.periodStart}|${r.userHash}` === selectedKey,
  );
  const sliceCount = Math.max(1, punishments.length);
  const sliceAngle = 360 / sliceCount;

  function handleSpin() {
    if (spinning || !punishments.length) return;
    setStatusMessage(null);
    setResult(null);
    const chosenIndex = Math.floor(Math.random() * punishments.length);
    const targetSliceCenter = chosenIndex * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * (sliceAngle * 0.5);
    const extraSpins = 5 * 360;
    const desiredFinalMod = (360 - targetSliceCenter + jitter + 360) % 360;
    const currentMod = rotation % 360;
    const delta = extraSpins + ((desiredFinalMod - currentMod + 360) % 360);

    setSpinning(true);
    setRotation((prev) => prev + delta);
    window.setTimeout(() => {
      setSpinning(false);
      setResult(punishments[chosenIndex]);
    }, 4200);
  }

  async function handleSavePunishment() {
    if (!result || !selectedRecord) return;
    if (isDemo) {
      setRecords((prev) =>
        prev.map((item) =>
          item.periodStart === selectedRecord.periodStart &&
          item.userHash === selectedRecord.userHash
            ? { ...item, punishmentText: result, status: "pending" }
            : item,
        ),
      );
      setStatusMessage("Vonis tersimpan (mode demo).");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/group/violations${authQuery}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodStart: selectedRecord.periodStart,
          userHash: selectedRecord.userHash,
          punishmentText: result,
        }),
      });
      if (!res.ok) throw new Error("save_failed");
      const data = (await res.json()) as { records?: ViolationRecord[] };
      if (data.records) setRecords(data.records);
      setStatusMessage(`Vonis untuk ${selectedRecord.name} berhasil disimpan.`);
    } catch {
      setStatusMessage("Gagal menyimpan vonis. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(record: ViolationRecord) {
    const nextStatus = record.status === "done" ? "pending" : "done";
    if (isDemo) {
      setRecords((prev) =>
        prev.map((item) =>
          item.periodStart === record.periodStart && item.userHash === record.userHash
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
      // Ignore transient network failure
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
            Spin Wheel Hukuman
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{scopeName}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/${authQuery}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-10 gap-1.5")}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Dashboard
          </a>
          <a
            href={`/settings${authQuery}`}
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "min-h-10 gap-1.5")}
          >
            <Settings className="size-3.5" aria-hidden="true" />
            Atur Hukuman
          </a>
        </div>
      </header>

      {!punishmentEnabled ? (
        <Card className="border-border/70 bg-card">
          <CardHeader>
            <CardTitle className="font-heading text-lg">Sistem Hukuman Nonaktif</CardTitle>
            <CardDescription>
              Hukuman sedang dimatikan untuk grup ini. Aktifkan kembali di halaman Pengaturan.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Spin Wheel */}
          <Card className="border-border/70 bg-card lg:col-span-7">
            <CardHeader className="pb-3">
              <CardTitle className="font-heading text-lg">Roda Sidang</CardTitle>
              <CardDescription>
                Pilih pelanggar lalu putar roda untuk menentukan hukumannya.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-5">
              {pendingRecords.length > 0 ? (
                <div className="w-full max-w-sm">
                  <Select
                    value={selectedKey}
                    onValueChange={(value) => {
                      if (value) setSelectedKey(value);
                    }}
                  >
                    <SelectTrigger className="min-h-10 w-full bg-background">
                      <SelectValue placeholder="Pilih pelanggar">
                        {selectedRecord
                          ? `${selectedRecord.name} (${selectedRecord.periodLabel})`
                          : "Pilih pelanggar"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {pendingRecords.map((item) => {
                        const key = `${item.periodStart}|${item.userHash}`;
                        return (
                          <SelectItem key={key} value={key}>
                            {item.name} · {item.periodLabel} ({item.messageCount}/{item.minimumRequired})
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Tidak ada pelanggar yang menunggu vonis, tapi roda tetap bisa diputar untuk seru-seruan.
                </p>
              )}

              {/* SVG Wheel */}
              <div className="relative flex items-center justify-center py-2">
                {/* Top Pointer */}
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
                  className="size-72 sm:size-80"
                  role="img"
                  aria-label="Roda spin hukuman"
                >
                  <g
                    style={{
                      transform: `rotate(${rotation}deg)`,
                      transformOrigin: "160px 160px",
                      transition: spinning
                        ? "transform 4.2s cubic-bezier(0.16, 1, 0.3, 1)"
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
                onClick={handleSpin}
                disabled={spinning || !punishments.length}
                className="min-h-11 min-w-44 gap-2"
              >
                <RotateCw
                  className={cn("size-4", spinning && "animate-spin")}
                  aria-hidden="true"
                />
                {spinning ? "Memutar..." : "Putar Roda"}
              </Button>

              {result ? (
                <div className="w-full rounded-xl border border-primary/50 bg-background p-4 text-center">
                  <p className="text-xs text-muted-foreground">Hasil Vonis</p>
                  <p className="mt-1 font-heading text-lg font-semibold text-primary">
                    {result}
                  </p>
                  {selectedRecord ? (
                    <div className="mt-3 flex flex-col items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleSavePunishment}
                        disabled={saving}
                        className="min-h-10"
                      >
                        {saving
                          ? "Menyimpan..."
                          : `Simpan Vonis untuk ${selectedRecord.name}`}
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {statusMessage ? (
                <p className="text-xs text-muted-foreground" role="status">
                  {statusMessage}
                </p>
              ) : null}
            </CardContent>
          </Card>

          {/* Right: Punishment Ledger */}
          <Card className="border-border/70 bg-card lg:col-span-5">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-heading text-lg">
                  Daftar Tunggu Hukuman
                </CardTitle>
                <Badge variant="secondary" className="tabular-nums">
                  {pendingRecords.length} belum lunas
                </Badge>
              </div>
              <CardDescription>
                Tandai lunas setelah pelanggar menyelesaikan hukumannya.
              </CardDescription>
            </CardHeader>

            <Separator />

            <CardContent className="pt-4">
              {records.length > 0 ? (
                <ul className="space-y-3">
                  {records.map((record) => {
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
                              {record.periodLabel} · {record.messageCount}/{record.minimumRequired} pesan
                            </p>
                          </div>
                          <Badge variant={isDone ? "secondary" : "outline"}>
                            {isDone ? "Lunas" : "Belum"}
                          </Badge>
                        </div>

                        <p className="text-xs text-foreground/90">
                          {record.punishmentText ?? "Belum diputar di roda hukuman."}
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
                  Belum ada catatan pelanggaran di grup ini.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </main>
  );
}
