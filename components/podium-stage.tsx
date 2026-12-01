"use client";

import { useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { Separator } from "@/components/ui/separator";
import type { PodiumMember } from "@/lib/stats";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 7;

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function CrownSvg() {
  return (
    <svg
      viewBox="0 0 64 40"
      width={48}
      height={30}
      className="mx-auto mb-1 drop-shadow-sm"
      aria-hidden="true"
    >
      <path
        d="M6 34L11 11L23 22L32 6L41 22L53 11L58 34H6Z"
        fill="#E0B45A"
        stroke="#FAF3EA"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="6" r="3" fill="#FAF3EA" />
      <circle cx="11" cy="11" r="2.5" fill="#FAF3EA" />
      <circle cx="53" cy="11" r="2.5" fill="#FAF3EA" />
      <rect x="8" y="34" width="48" height="4" rx="2" fill="#C9963B" />
    </svg>
  );
}

function RoundMascot({
  member,
  rank,
  animated,
}: {
  member: PodiumMember;
  rank: 1 | 2 | 3;
  animated: boolean;
}) {
  const isFirst = rank === 1;
  const avatarSize = isFirst ? "size-24 sm:size-28" : "size-20 sm:size-24";
  const limbColor = isFirst ? "#E0B45A" : "#E8D5C8";

  return (
    <div
      className={cn(
        "relative flex flex-col items-center select-none",
        animated && "mascot-animated",
      )}
    >
      {isFirst ? <CrownSvg /> : <div className="h-[34px]" aria-hidden="true" />}

      {/* Circular PP with floating arms & legs */}
      <div className="mascot-body relative flex items-center justify-center px-7 pb-5">
        {/* Floating Left Arm */}
        <svg
          viewBox="0 0 36 32"
          width={32}
          height={28}
          className="mascot-arm-left absolute -left-0.5 top-1/2 -translate-y-1/2"
          aria-hidden="true"
        >
          <path
            d="M30 17 C20 17, 13 13, 8 7"
            fill="none"
            stroke={limbColor}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="7" cy="7" r="3.5" fill={limbColor} />
        </svg>

        {/* Circular Avatar (PP) */}
        <Avatar
          className={cn(
            avatarSize,
            "ring-2 ring-offset-2 ring-offset-[#1b080d]",
            isFirst ? "ring-[#E0B45A]" : "ring-[#8a3a4d]",
          )}
        >
          {member.pictureUrl ? (
            <AvatarImage
              src={member.pictureUrl}
              alt={`Foto profil ${member.name}`}
              width={112}
              height={112}
            />
          ) : null}
          <AvatarFallback className="bg-[#3f1621] text-lg font-semibold text-[#faf3ea]">
            {initials(member.name)}
          </AvatarFallback>
        </Avatar>

        {/* Floating Right Arm */}
        <svg
          viewBox="0 0 36 32"
          width={32}
          height={28}
          className="mascot-arm-right absolute -right-0.5 top-1/2 -translate-y-1/2"
          aria-hidden="true"
        >
          <path
            d="M6 17 C16 17, 23 13, 28 7"
            fill="none"
            stroke={limbColor}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="29" cy="7" r="3.5" fill={limbColor} />
        </svg>

        {/* Floating Legs */}
        <div
          className="absolute bottom-0 left-1/2 flex -translate-x-1/2 gap-5"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 28" width={20} height={24} className="mascot-leg-left">
            <path
              d="M12 4 C12 12, 11 18, 7 22"
              fill="none"
              stroke={limbColor}
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
          <svg viewBox="0 0 24 28" width={20} height={24} className="mascot-leg-right">
            <path
              d="M12 4 C12 12, 13 18, 17 22"
              fill="none"
              stroke={limbColor}
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

export function PodiumStage({
  scopeName,
  lastWeekRange,
  members,
  isDemo,
}: {
  scopeName: string;
  lastWeekRange: string;
  members: PodiumMember[];
  isDemo: boolean;
}) {
  const [page, setPage] = useState(0);
  const [animated, setAnimated] = useState(true);

  const topThree = members.slice(0, 3);
  const restMembers = members.slice(3);
  const totalPages = Math.max(1, Math.ceil(restMembers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleRest = restMembers.slice(
    safePage * PAGE_SIZE,
    (safePage + 1) * PAGE_SIZE,
  );

  // Podium display order: 2nd (left), 1st (center), 3rd (right)
  const podiumSlots: Array<{
    rank: 1 | 2 | 3;
    member?: PodiumMember;
    pedestalHeight: string;
    pedestalStyle: string;
  }> = [
    {
      rank: 2,
      member: topThree[1],
      pedestalHeight: "h-28 sm:h-36",
      pedestalStyle: "bg-[#38131d] border-[#6b2a3b]",
    },
    {
      rank: 1,
      member: topThree[0],
      pedestalHeight: "h-40 sm:h-48",
      pedestalStyle: "bg-[#4a1824] border-[#E0B45A]/70",
    },
    {
      rank: 3,
      member: topThree[2],
      pedestalHeight: "h-24 sm:h-28",
      pedestalStyle: "bg-[#2e0f17] border-[#582230]",
    },
  ];

  return (
    <section
      id="podium"
      aria-labelledby="podium-title"
      className="theater-curtain relative flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden"
    >
      {/* Subtle theater valance strip */}
      <div className="curtain-valance h-3 w-full shrink-0" aria-hidden="true" />

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-5 sm:px-6 lg:grid lg:grid-cols-12 lg:gap-6 lg:py-6">
        {/* Left 3/4: Podium 1, 2, 3 */}
        <div className="flex flex-col justify-between lg:col-span-9 lg:min-h-0">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>{scopeName}</span>
                <span aria-hidden="true">·</span>
                <span>{lastWeekRange}</span>
                {isDemo ? (
                  <Badge variant="secondary" className="text-xs">
                    Data demo
                  </Badge>
                ) : null}
              </div>
              <h1
                id="podium-title"
                className="mt-1 font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
              >
                Panggung Juara Minggu Lalu
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAnimated((prev) => !prev)}
                aria-pressed={animated}
                className="min-h-10 gap-1.5"
              >
                {animated ? (
                  <>
                    <Pause className="size-3.5" aria-hidden="true" />
                    Jeda gerak
                  </>
                ) : (
                  <>
                    <Play className="size-3.5" aria-hidden="true" />
                    Putar gerak
                  </>
                )}
              </Button>
              <a
                href="#analitik"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "min-h-10 gap-1.5",
                )}
              >
                Analitik
                <ChevronDown className="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </header>

          {/* Podium Stage Floor */}
          {topThree.length > 0 ? (
            <div className="mt-6 flex flex-1 items-end justify-center gap-3 pb-2 sm:gap-6 lg:mt-0">
              {podiumSlots.map((slot) =>
                slot.member ? (
                  <div
                    key={slot.member.userHash}
                    className="flex w-1/3 max-w-[230px] flex-col items-center"
                  >
                    <RoundMascot
                      member={slot.member}
                      rank={slot.rank}
                      animated={animated}
                    />
                    <div
                      className={cn(
                        "mt-2 flex w-full flex-col items-center justify-between rounded-t-xl border px-3 py-4 text-center",
                        slot.pedestalHeight,
                        slot.pedestalStyle,
                      )}
                    >
                      <span
                        className={cn(
                          "font-heading text-2xl font-bold tabular-nums",
                          slot.rank === 1 ? "text-primary" : "text-muted-foreground",
                        )}
                      >
                        #{slot.rank}
                      </span>
                      <div className="w-full space-y-0.5">
                        <p className="truncate text-base font-semibold text-foreground sm:text-lg">
                          {slot.member.name}
                        </p>
                        <p className="text-sm tabular-nums text-muted-foreground">
                          {slot.member.count} pesan
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    key={`empty-${slot.rank}`}
                    className="flex w-1/3 max-w-[230px] flex-col items-center opacity-50"
                  >
                    <div
                      className={cn(
                        "flex w-full flex-col items-center justify-center rounded-t-xl border border-dashed px-3 py-4 text-center",
                        slot.pedestalHeight,
                        slot.pedestalStyle,
                      )}
                    >
                      <span className="font-heading text-xl text-muted-foreground">
                        #{slot.rank}
                      </span>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Belum ada
                      </p>
                    </div>
                  </div>
                ),
              )}
            </div>
          ) : (
            <Card className="my-auto border-border bg-card/90">
              <CardHeader>
                <CardTitle>Belum ada data minggu lalu</CardTitle>
                <CardDescription>
                  Podium akan terisi otomatis setelah grup melewati satu periode
                  mingguan (Senin 00:00 - Minggu 23:59 WIB).
                </CardDescription>
              </CardHeader>
            </Card>
          )}
        </div>

        {/* Right 1/4: Rank 4 to Last with Pagination */}
        <div className="flex flex-col lg:col-span-3 lg:min-h-0">
          <Card className="flex flex-1 flex-col justify-between border-border bg-card/95 lg:min-h-0">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-heading text-lg">
                  Urutan Berikutnya
                </CardTitle>
                <Badge variant="secondary" className="tabular-nums">
                  {restMembers.length} orang
                </Badge>
              </div>
              <CardDescription>Peringkat ke-4 sampai terakhir</CardDescription>
            </CardHeader>

            <Separator />

            <CardContent className="flex-1 py-3">
              {visibleRest.length > 0 ? (
                <ol
                  start={safePage * PAGE_SIZE + 4}
                  className="divide-y divide-border/70"
                  aria-label="Daftar urutan peringkat keempat sampai terakhir"
                >
                  {visibleRest.map((member) => (
                    <li
                      key={member.userHash}
                      className="flex items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <span className="truncate text-foreground">
                        {member.rank}. {member.name} ({member.count} pesan)
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="flex h-full min-h-32 items-center justify-center text-center text-sm text-muted-foreground">
                  Semua peserta minggu lalu sudah masuk 3 besar di podium.
                </div>
              )}
            </CardContent>

            {restMembers.length > PAGE_SIZE ? (
              <>
                <Separator />
                <CardFooter className="flex items-center justify-between gap-2 py-3">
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
      </div>
    </section>
  );
}
