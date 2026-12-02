"use client";

import { useState } from "react";
import { ArrowLeft, Check, Plus, RotateCw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  PREBUILT_PUNISHMENTS,
  type GroupSettings,
} from "@/lib/group-settings";
import { cn } from "@/lib/utils";

function SettingToggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <div className="space-y-0.5">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Button
        type="button"
        size="sm"
        variant={checked ? "default" : "outline"}
        onClick={() => onChange(!checked)}
        aria-pressed={checked}
        className="min-h-9 min-w-20 shrink-0 text-xs"
      >
        {checked ? "Aktif" : "Nonaktif"}
      </Button>
    </div>
  );
}

export function GroupSettingsPage({
  scopeName,
  initialSettings,
  authQuery,
  isDemo,
}: {
  scopeName: string;
  initialSettings: GroupSettings;
  authQuery: string;
  isDemo: boolean;
}) {
  const [settings, setSettings] = useState<GroupSettings>(initialSettings);
  const [customInput, setCustomInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function addCustomPunishment() {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    if (settings.punishments.some((p) => p.toLowerCase() === trimmed.toLowerCase())) {
      setCustomInput("");
      return;
    }
    setSettings((prev) => ({
      ...prev,
      punishments: [...prev.punishments, trimmed.slice(0, 120)],
    }));
    setCustomInput("");
  }

  function removePunishment(target: string) {
    setSettings((prev) => ({
      ...prev,
      punishments: prev.punishments.filter((item) => item !== target),
    }));
  }

  function togglePrebuilt(item: string) {
    const exists = settings.punishments.some(
      (p) => p.toLowerCase() === item.toLowerCase(),
    );
    if (exists) {
      removePunishment(item);
    } else {
      setSettings((prev) => ({
        ...prev,
        punishments: [...prev.punishments, item],
      }));
    }
  }

  async function handleSave() {
    if (isDemo) {
      setMessage("Pengaturan disimpan (mode demo).");
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/group/settings${authQuery}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error("save_failed");
      const data = (await res.json()) as { settings?: GroupSettings };
      if (data.settings) setSettings(data.settings);
      setMessage("Pengaturan grup berhasil disimpan.");
    } catch {
      setMessage("Gagal menyimpan pengaturan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col gap-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
            Pengaturan Grup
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
            href={`/spin${authQuery}`}
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "min-h-10 gap-1.5")}
          >
            <RotateCw className="size-3.5" aria-hidden="true" />
            Spin Wheel
          </a>
        </div>
      </header>

      <Card className="border-border/70 bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="font-heading text-lg">Aturan & Otomatisasi</CardTitle>
          <CardDescription>
            Pengaturan ini hanya berlaku untuk grup {scopeName}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <SettingToggle
            label="Batas Minimal Pesan"
            description="Jika nonaktif, bot berjalan dalam mode leaderboard tanpa daftar pelanggar."
            checked={settings.complianceEnabled}
            onChange={(v) => setSettings((prev) => ({ ...prev, complianceEnabled: v }))}
          />

          {settings.complianceEnabled ? (
            <label className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-background/70 px-3.5 py-2.5 text-sm">
              <span className="text-muted-foreground">Target minimal pesan per minggu</span>
              <input
                type="number"
                min={1}
                max={200}
                value={settings.weeklyMinimum}
                onChange={(event) =>
                  setSettings((prev) => ({
                    ...prev,
                    weeklyMinimum: Math.max(1, Math.min(200, Number(event.target.value) || 1)),
                  }))
                }
                className="h-9 w-24 rounded-md border border-border bg-card px-3 text-right font-semibold tabular-nums text-foreground"
              />
            </label>
          ) : null}

          <Separator />

          <SettingToggle
            label="Sistem Hukuman & Spin Wheel"
            description="Aktifkan perintah !spin dan halaman roda hukuman untuk pelanggar."
            checked={settings.punishmentEnabled}
            onChange={(v) => setSettings((prev) => ({ ...prev, punishmentEnabled: v }))}
          />
          <SettingToggle
            label="Laporan Mingguan Otomatis"
            description="Kirim kartu rekap & podium otomatis setiap awal minggu."
            checked={settings.weeklyReportEnabled}
            onChange={(v) => setSettings((prev) => ({ ...prev, weeklyReportEnabled: v }))}
          />
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="font-heading text-lg">Daftar Hukuman Spin Wheel</CardTitle>
            <Badge variant="secondary" className="tabular-nums">
              {settings.punishments.length} aktif
            </Badge>
          </div>
          <CardDescription>
            Pilih dari preset bawaan atau tambahkan hukuman custom milik grup sendiri.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Custom input */}
          <div className="flex gap-2">
            <input
              type="text"
              value={customInput}
              onChange={(event) => setCustomInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addCustomPunishment();
                }
              }}
              placeholder="Tambah hukuman baru (contoh: Traktir gorengan)"
              className="h-10 flex-1 rounded-md border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <Button type="button" onClick={addCustomPunishment} className="min-h-10 gap-1.5">
              <Plus className="size-4" aria-hidden="true" />
              Tambah
            </Button>
          </div>

          {/* Active punishments */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Hukuman aktif di roda</p>
            {settings.punishments.length > 0 ? (
              <ul className="space-y-1.5">
                {settings.punishments.map((item) => (
                  <li
                    key={item}
                    className="flex items-center justify-between gap-2 rounded-lg bg-background/70 px-3 py-2 text-sm"
                  >
                    <span className="text-foreground">{item}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removePunishment(item)}
                      aria-label={`Hapus ${item}`}
                      className="size-8 p-0 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                Daftar kosong (akan memakai preset default saat disimpan).
              </p>
            )}
          </div>

          <Separator />

          {/* Prebuilt presets */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Preset bawaan (klik untuk tambah/hapus)</p>
            <div className="flex flex-wrap gap-2">
              {PREBUILT_PUNISHMENTS.map((preset) => {
                const active = settings.punishments.some(
                  (p) => p.toLowerCase() === preset.toLowerCase(),
                );
                return (
                  <Button
                    key={preset}
                    type="button"
                    size="sm"
                    variant={active ? "secondary" : "outline"}
                    onClick={() => togglePrebuilt(preset)}
                    className="h-auto min-h-9 whitespace-normal py-1.5 text-left text-xs"
                  >
                    {active ? <Check className="mr-1.5 size-3.5 text-primary" aria-hidden="true" /> : null}
                    {preset}
                  </Button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 pb-6">
        <p className="text-xs text-muted-foreground" role="status">
          {message ?? "Perubahan akan langsung berlaku untuk bot dan roda spin grup ini."}
        </p>
        <Button type="button" onClick={handleSave} disabled={saving} className="min-h-11 min-w-40">
          {saving ? "Menyimpan..." : "Simpan Pengaturan"}
        </Button>
      </div>
    </main>
  );
}
