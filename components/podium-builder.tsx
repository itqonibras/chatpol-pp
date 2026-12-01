"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
} from "lucide-react";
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
import {
  DEFAULT_PODIUM_CONFIG,
  podiumConfigToQuery,
  type PodiumDebugLayer,
  type PodiumFontFamily,
  type PodiumLayoutConfig,
} from "@/lib/podium-config";
import { cn } from "@/lib/utils";

type InspectorTab = "header" | "mascot" | "podium" | "canvas";

const DEBUG_LAYERS: Array<{ value: PodiumDebugLayer; label: string }> = [
  { value: "none", label: "Debug: Mati" },
  { value: "all", label: "Debug: Semua layer" },
  { value: "header", label: "Layer: Header (ungu)" },
  { value: "crown", label: "Layer: Mahkota (kuning)" },
  { value: "avatar", label: "Layer: Avatar (biru)" },
  { value: "hands", label: "Layer: Tangan (pink)" },
  { value: "feet", label: "Layer: Kaki (hijau)" },
  { value: "pedestal", label: "Layer: Podium (oranye)" },
];

function ToggleField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant={checked ? "secondary" : "outline"}
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
      className={cn(
        "h-9 justify-between gap-2 px-2.5 text-xs",
        !checked && "opacity-60",
      )}
    >
      <span className="truncate">{label}</span>
      {checked ? (
        <Eye className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
      ) : (
        <EyeOff className="size-3.5 shrink-0" aria-hidden="true" />
      )}
    </Button>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "px",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums text-foreground">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-2 w-full cursor-pointer accent-[#e0b45a]"
      />
    </label>
  );
}

function FontWeightRow({
  label,
  font,
  weight,
  onFontChange,
  onWeightChange,
}: {
  label: string;
  font?: PodiumFontFamily;
  weight: 400 | 700;
  onFontChange?: (font: PodiumFontFamily) => void;
  onWeightChange: (weight: 400 | 700) => void;
}) {
  return (
    <div className="space-y-1.5">
      <span className="block text-xs text-muted-foreground">{label}</span>
      <div className="flex flex-wrap items-center gap-2">
        {font && onFontChange ? (
          <Select
            value={font}
            onValueChange={(value) => {
              if (value === "Fraunces" || value === "Plus Jakarta Sans") {
                onFontChange(value);
              }
            }}
          >
            <SelectTrigger className="h-9 flex-1 bg-background text-xs">
              <SelectValue>{font}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Fraunces">Fraunces (Serif)</SelectItem>
              <SelectItem value="Plus Jakarta Sans">
                Plus Jakarta Sans
              </SelectItem>
            </SelectContent>
          </Select>
        ) : null}
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant={weight === 400 ? "default" : "outline"}
            onClick={() => onWeightChange(400)}
            className="h-9 px-2.5 text-xs"
          >
            Regular
          </Button>
          <Button
            type="button"
            size="sm"
            variant={weight === 700 ? "default" : "outline"}
            onClick={() => onWeightChange(700)}
            className="h-9 px-2.5 text-xs"
          >
            Bold
          </Button>
        </div>
      </div>
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="inline-flex items-center gap-2">
        <span className="font-mono text-foreground">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-8 w-10 cursor-pointer rounded border border-border bg-transparent p-0.5"
        />
      </span>
    </label>
  );
}

export function PodiumBuilder() {
  const [config, setConfig] = useState<PodiumLayoutConfig>(
    DEFAULT_PODIUM_CONFIG,
  );
  const [debugLayer, setDebugLayer] = useState<PodiumDebugLayer>("all");
  const [activeTab, setActiveTab] = useState<InspectorTab>("mascot");
  const [imageUrl, setImageUrl] = useState<string>(
    `/api/og/podium?${podiumConfigToQuery(DEFAULT_PODIUM_CONFIG, "all")}`,
  );
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const update = <K extends keyof PodiumLayoutConfig>(
    key: K,
    value: PodiumLayoutConfig[K],
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextUrl = `/api/og/podium?${podiumConfigToQuery(config, debugLayer)}`;
      setLoading(true);
      setImageUrl(nextUrl);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [config, debugLayer]);

  async function handleCopyJson() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(config, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  const tabs: Array<{ id: InspectorTab; label: string }> = [
    { id: "mascot", label: "Maskot" },
    { id: "podium", label: "Podium" },
    { id: "header", label: "Header" },
    { id: "canvas", label: "Canvas" },
  ];

  const debugLabel =
    DEBUG_LAYERS.find((item) => item.value === debugLayer)?.label ??
    "Debug: Mati";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
            Podium Image Builder
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            On/off komponen, skala proporsional maskot, posisi X/Y, font, dan
            bold per layer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setConfig(DEFAULT_PODIUM_CONFIG)}
            className="min-h-10 gap-1.5"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Reset
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleCopyJson}
            className="min-h-10 gap-1.5"
          >
            {copied ? (
              <>
                <Check className="size-3.5" aria-hidden="true" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="size-3.5" aria-hidden="true" />
                Copy Config JSON
              </>
            )}
          </Button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Live Rendered PNG Preview + On/Off Component Bar */}
        <div className="space-y-4 lg:col-span-7">
          <Card className="border-border/70 bg-card">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
              <div className="flex items-center gap-2">
                <CardTitle className="font-heading text-lg">
                  Live Output PNG
                </CardTitle>
                <Badge variant="secondary" className="tabular-nums">
                  {config.width}×{config.height}
                </Badge>
                {loading ? (
                  <Loader2
                    className="size-4 animate-spin text-primary"
                    aria-label="Memuat preview"
                  />
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={debugLayer}
                  onValueChange={(value) => {
                    if (value) setDebugLayer(value as PodiumDebugLayer);
                  }}
                >
                  <SelectTrigger
                    aria-label="Pilih debug layer"
                    className="h-9 min-w-44 bg-background text-xs"
                  >
                    <SelectValue>{debugLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent align="end">
                    {DEBUG_LAYERS.map((layer) => (
                      <SelectItem key={layer.value} value={layer.value}>
                        {layer.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <a
                  href={imageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "h-9 gap-1.5 text-xs",
                  )}
                >
                  Tab baru
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              <div className="overflow-hidden rounded-xl border border-border bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Preview gambar podium"
                  width={config.width}
                  height={config.height}
                  onLoad={() => setLoading(false)}
                  onError={() => setLoading(false)}
                  className={cn(
                    "block h-auto w-full transition-opacity duration-150",
                    loading && "opacity-70",
                  )}
                />
              </div>

              {/* Quick Component On/Off Toggles */}
              <div className="space-y-2 pt-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Tampilkan / Sembunyikan Komponen
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <ToggleField
                    label="Judul"
                    checked={config.showTitle}
                    onChange={(v) => update("showTitle", v)}
                  />
                  <ToggleField
                    label="Tanggal"
                    checked={config.showSubtitle}
                    onChange={(v) => update("showSubtitle", v)}
                  />
                  <ToggleField
                    label="Mahkota"
                    checked={config.showCrown}
                    onChange={(v) => update("showCrown", v)}
                  />
                  <ToggleField
                    label="Tangan"
                    checked={config.showHands}
                    onChange={(v) => update("showHands", v)}
                  />
                  <ToggleField
                    label="Kaki"
                    checked={config.showFeet}
                    onChange={(v) => update("showFeet", v)}
                  />
                  <ToggleField
                    label="Angka #Rank"
                    checked={config.showRank}
                    onChange={(v) => update("showRank", v)}
                  />
                  <ToggleField
                    label="Nama"
                    checked={config.showName}
                    onChange={(v) => update("showName", v)}
                  />
                  <ToggleField
                    label="Jumlah Pesan"
                    checked={config.showCount}
                    onChange={(v) => update("showCount", v)}
                  />
                </div>
              </div>

              <CardDescription className="text-xs">
                Preview ini adalah PNG asli dari <code>/api/og/podium</code>{" "}
                (identik 100% dengan yang dikirim ke LINE).
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-sm">
                Config JSON Aktif
              </CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="max-h-48 overflow-auto rounded-lg bg-background p-3 text-xs text-muted-foreground">
                {JSON.stringify(config, null, 2)}
              </pre>
            </CardContent>
          </Card>
        </div>

        {/* Right: Per-Layer Component Controls */}
        <div className="lg:col-span-5">
          <Card className="border-border/70 bg-card">
            <CardHeader className="pb-3">
              <CardTitle className="font-heading text-lg">
                Inspector Layer
              </CardTitle>
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {tabs.map((tab) => (
                  <Button
                    key={tab.id}
                    type="button"
                    size="sm"
                    variant={activeTab === tab.id ? "default" : "outline"}
                    onClick={() => setActiveTab(tab.id)}
                    className="h-9 text-xs"
                  >
                    {tab.label}
                  </Button>
                ))}
              </div>
            </CardHeader>

            <Separator />

            <CardContent className="space-y-4 pt-4">
              {activeTab === "mascot" ? (
                <>
                  <SliderField
                    label="Skala Maskot #1 (Avatar + Mahkota + Tangan + Kaki)"
                    value={config.mascot1Scale}
                    min={50}
                    max={180}
                    unit="%"
                    onChange={(v) => update("mascot1Scale", v)}
                  />
                  <SliderField
                    label="Skala Maskot #2 & #3 (Proporsional)"
                    value={config.mascotOtherScale}
                    min={50}
                    max={180}
                    unit="%"
                    onChange={(v) => update("mascotOtherScale", v)}
                  />
                  <SliderField
                    label="Posisi Vertikal Maskot (Y)"
                    value={config.mascotOffsetY}
                    min={-80}
                    max={80}
                    onChange={(v) => update("mascotOffsetY", v)}
                  />

                  <Separator />

                  <SliderField
                    label="Posisi Mahkota X"
                    value={config.crownOffsetX}
                    min={-60}
                    max={60}
                    onChange={(v) => update("crownOffsetX", v)}
                  />
                  <SliderField
                    label="Posisi Mahkota Y"
                    value={config.crownOffsetY}
                    min={-40}
                    max={40}
                    onChange={(v) => update("crownOffsetY", v)}
                  />

                  <Separator />

                  <SliderField
                    label="Posisi Tangan X (Keluar / Masuk)"
                    value={config.handsOffsetX}
                    min={-30}
                    max={30}
                    onChange={(v) => update("handsOffsetX", v)}
                  />
                  <SliderField
                    label="Posisi Tangan Y (Naik / Turun)"
                    value={config.handsOffsetY}
                    min={-40}
                    max={40}
                    onChange={(v) => update("handsOffsetY", v)}
                  />
                  <SliderField
                    label="Posisi Kaki Y (Jarak dari Badan)"
                    value={config.feetOffsetY}
                    min={-30}
                    max={30}
                    onChange={(v) => update("feetOffsetY", v)}
                  />
                </>
              ) : null}

              {activeTab === "podium" ? (
                <>
                  <SliderField
                    label="Posisi Grup Podium X"
                    value={config.podiumOffsetX}
                    min={-200}
                    max={200}
                    onChange={(v) => update("podiumOffsetX", v)}
                  />
                  <SliderField
                    label="Posisi Grup Podium Y"
                    value={config.podiumOffsetY}
                    min={-120}
                    max={120}
                    onChange={(v) => update("podiumOffsetY", v)}
                  />
                  <SliderField
                    label="Lebar Kolom Podium"
                    value={config.slotWidth}
                    min={180}
                    max={340}
                    onChange={(v) => update("slotWidth", v)}
                  />
                  <SliderField
                    label="Jarak Antar Podium"
                    value={config.slotGap}
                    min={8}
                    max={96}
                    onChange={(v) => update("slotGap", v)}
                  />
                  <SliderField
                    label="Tinggi Podium #1"
                    value={config.pedestal1Height}
                    min={120}
                    max={360}
                    onChange={(v) => update("pedestal1Height", v)}
                  />
                  <SliderField
                    label="Tinggi Podium #2"
                    value={config.pedestal2Height}
                    min={90}
                    max={320}
                    onChange={(v) => update("pedestal2Height", v)}
                  />
                  <SliderField
                    label="Tinggi Podium #3"
                    value={config.pedestal3Height}
                    min={80}
                    max={280}
                    onChange={(v) => update("pedestal3Height", v)}
                  />
                  <SliderField
                    label="Sudut Podium (Radius)"
                    value={config.pedestalRadius}
                    min={0}
                    max={40}
                    onChange={(v) => update("pedestalRadius", v)}
                  />
                  <SliderField
                    label="Padding Vertikal Podium"
                    value={config.pedestalPaddingY}
                    min={8}
                    max={48}
                    onChange={(v) => update("pedestalPaddingY", v)}
                  />

                  <Separator />

                  <SliderField
                    label="Ukuran Angka #1/#2/#3"
                    value={config.rankSize}
                    min={18}
                    max={60}
                    onChange={(v) => update("rankSize", v)}
                  />
                  <SliderField
                    label="Posisi Angka #Rank (Y)"
                    value={config.rankOffsetY}
                    min={-40}
                    max={40}
                    onChange={(v) => update("rankOffsetY", v)}
                  />
                  <FontWeightRow
                    label="Font & Bold Angka Rank"
                    font={config.rankFont}
                    weight={config.rankWeight}
                    onFontChange={(v) => update("rankFont", v)}
                    onWeightChange={(v) => update("rankWeight", v)}
                  />
                  <SliderField
                    label="Ukuran Nama"
                    value={config.nameSize}
                    min={16}
                    max={44}
                    onChange={(v) => update("nameSize", v)}
                  />
                  <FontWeightRow
                    label="Font & Bold Nama"
                    font={config.nameFont}
                    weight={config.nameWeight}
                    onFontChange={(v) => update("nameFont", v)}
                    onWeightChange={(v) => update("nameWeight", v)}
                  />
                  <SliderField
                    label="Ukuran Jumlah Pesan"
                    value={config.countSize}
                    min={12}
                    max={34}
                    onChange={(v) => update("countSize", v)}
                  />
                  <FontWeightRow
                    label="Bold Jumlah Pesan"
                    weight={config.countWeight}
                    onWeightChange={(v) => update("countWeight", v)}
                  />
                  <SliderField
                    label="Posisi Blok Nama & Pesan (Y)"
                    value={config.nameGroupOffsetY}
                    min={-40}
                    max={40}
                    onChange={(v) => update("nameGroupOffsetY", v)}
                  />
                </>
              ) : null}

              {activeTab === "header" ? (
                <>
                  <label className="block space-y-1.5">
                    <span className="text-xs text-muted-foreground">
                      Teks Judul
                    </span>
                    <input
                      type="text"
                      value={config.titleText}
                      onChange={(event) =>
                        update("titleText", event.target.value)
                      }
                      className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                    />
                  </label>

                  <SliderField
                    label="Posisi Header X"
                    value={config.headerOffsetX}
                    min={-300}
                    max={300}
                    onChange={(v) => update("headerOffsetX", v)}
                  />
                  <SliderField
                    label="Posisi Header Y"
                    value={config.headerOffsetY}
                    min={-100}
                    max={200}
                    onChange={(v) => update("headerOffsetY", v)}
                  />
                  <SliderField
                    label="Ukuran Judul"
                    value={config.titleSize}
                    min={20}
                    max={84}
                    onChange={(v) => update("titleSize", v)}
                  />
                  <FontWeightRow
                    label="Font & Bold Judul"
                    font={config.titleFont}
                    weight={config.titleWeight}
                    onFontChange={(v) => update("titleFont", v)}
                    onWeightChange={(v) => update("titleWeight", v)}
                  />

                  <Separator />

                  <SliderField
                    label="Ukuran Tanggal (Sub)"
                    value={config.subtitleSize}
                    min={12}
                    max={42}
                    onChange={(v) => update("subtitleSize", v)}
                  />
                  <FontWeightRow
                    label="Font & Bold Tanggal"
                    font={config.subtitleFont}
                    weight={config.subtitleWeight}
                    onFontChange={(v) => update("subtitleFont", v)}
                    onWeightChange={(v) => update("subtitleWeight", v)}
                  />
                  <SliderField
                    label="Jarak Judul - Tanggal"
                    value={config.subtitleGap}
                    min={0}
                    max={32}
                    onChange={(v) => update("subtitleGap", v)}
                  />
                </>
              ) : null}

              {activeTab === "canvas" ? (
                <>
                  <SliderField
                    label="Lebar Canvas"
                    value={config.width}
                    min={800}
                    max={1400}
                    step={20}
                    onChange={(v) => update("width", v)}
                  />
                  <SliderField
                    label="Tinggi Canvas"
                    value={config.height}
                    min={500}
                    max={900}
                    step={20}
                    onChange={(v) => update("height", v)}
                  />
                  <SliderField
                    label="Padding Atas"
                    value={config.paddingTop}
                    min={12}
                    max={120}
                    onChange={(v) => update("paddingTop", v)}
                  />
                  <SliderField
                    label="Padding Kiri/Kanan"
                    value={config.paddingX}
                    min={16}
                    max={160}
                    onChange={(v) => update("paddingX", v)}
                  />

                  <Separator />

                  <ColorField
                    label="Warna Atas"
                    value={config.bgTop}
                    onChange={(v) => update("bgTop", v)}
                  />
                  <ColorField
                    label="Warna Tengah"
                    value={config.bgMid}
                    onChange={(v) => update("bgMid", v)}
                  />
                  <ColorField
                    label="Warna Bawah"
                    value={config.bgBottom}
                    onChange={(v) => update("bgBottom", v)}
                  />
                </>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
