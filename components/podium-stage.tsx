"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Loader2, RotateCw, Settings } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { GroupOption, PodiumMember } from "@/lib/stats";
import { cn } from "@/lib/utils";

const MOBILE_INITIAL_ITEMS = 5;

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
      viewBox="0 0 64 38"
      width={40}
      height={24}
      className="mx-auto mb-1 sm:h-[26px] sm:w-[44px]"
      aria-hidden="true"
    >
      <path
        d="M8 34L12 10L24 22L32 6L40 22L52 10L56 34H8Z"
        fill="#E0B45A"
      />
    </svg>
  );
}

function rankCircleClass(rank: number) {
  if (rank === 1) return "bg-[#E0B45A] text-[#14070a]";
  if (rank === 2) return "bg-[#C8CDD3] text-[#14070a]";
  if (rank === 3) return "bg-[#CD8B5A] text-[#14070a]";
  return "bg-[#261017] text-[#d8c2c7]";
}

function KirbyMascot({
  member,
  rank,
}: {
  member: PodiumMember;
  rank: 1 | 2 | 3;
}) {
  const isFirst = rank === 1;
  const avatarSize = isFirst ? "size-16 sm:size-28" : "size-14 sm:size-24";
  const limbColor = isFirst
    ? "bg-[#E0B45A]"
    : rank === 2
      ? "bg-[#C8CDD3]"
      : "bg-[#CD8B5A]";
  const backLimbColor = isFirst
    ? "bg-[#BA8F3E]"
    : rank === 2
      ? "bg-[#9FA6AE]"
      : "bg-[#A86F45]";

  return (
    <div className="relative flex flex-col items-center select-none pb-4 sm:pb-5">
      {/* Floating upper body: crown + circular PP + round Kirby hands */}
      <div className="mascot-body relative z-10 flex flex-col items-center">
        {isFirst ? (
          <CrownSvg />
        ) : (
          <div className="h-[28px] sm:h-[30px]" aria-hidden="true" />
        )}

        <div className="relative flex items-center justify-center">
          {/* Left round hand BEHIND the photo (z-0) for facing-left depth */}
          <span
            aria-hidden="true"
            className={cn(
              "mascot-hand-left absolute -left-2 top-[56%] z-0 h-3.5 w-4 rounded-full sm:-left-2.5 sm:h-5 sm:w-6",
              backLimbColor,
            )}
          />

          {/* Circular Profile Photo (z-10) */}
          <Avatar className={cn(avatarSize, "relative z-10")}>
            {member.pictureUrl ? (
              <AvatarImage
                src={member.pictureUrl}
                alt={`Foto profil ${member.name}`}
                width={112}
                height={112}
              />
            ) : null}
            <AvatarFallback className="bg-[#31121b] text-sm font-semibold text-[#faf3ea] sm:text-lg">
              {initials(member.name)}
            </AvatarFallback>
          </Avatar>

          {/* Right round hand IN FRONT of the photo edge (z-20) */}
          <span
            aria-hidden="true"
            className={cn(
              "mascot-hand-right absolute -right-1.5 top-[58%] z-20 h-3.5 w-4 rounded-full sm:-right-2 sm:h-5 sm:w-6",
              limbColor,
            )}
          />
        </div>
      </div>

      {/* Planted Kirby round feet resting directly on top of the podium (slightly separated from body) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/2 flex -translate-x-1/2 items-end gap-3 sm:gap-5"
      >
        <span
          className={cn("z-0 h-3 w-5 rounded-full sm:h-4 sm:w-7", backLimbColor)}
        />
        <span
          className={cn("z-20 h-3 w-5 rounded-full sm:h-4 sm:w-7", limbColor)}
        />
      </div>
    </div>
  );
}

export function PodiumStage({
  scopeName,
  lastWeekRange,
  members,
  isDemo,
  authQuery = "",
  punishmentEnabled = true,
  adminKey,
  selectedScopeHash,
  availableGroups,
}: {
  scopeName: string;
  lastWeekRange: string;
  members: PodiumMember[];
  isDemo: boolean;
  authQuery?: string;
  punishmentEnabled?: boolean;
  adminKey?: string;
  selectedScopeHash?: string;
  availableGroups?: GroupOption[];
}) {
  const router = useRouter();
  const [isSwitchingGroup, startGroupTransition] = useTransition();
  const [showAllRanking, setShowAllRanking] = useState(false);
  const topThree = members.slice(0, 3);
  const hasMoreRanking = members.length > MOBILE_INITIAL_ITEMS;

  function handleGroupChange(nextScope: string | null) {
    if (!nextScope || !adminKey || nextScope === selectedScopeHash) return;
    const params = new URLSearchParams({ admin: adminKey, scope: nextScope });
    startGroupTransition(() => {
      router.push(`/?${params.toString()}`);
    });
  }

  // Podium display order: 2nd (left), 1st (center), 3rd (right)
  const podiumSlots: Array<{
    rank: 1 | 2 | 3;
    member?: PodiumMember;
    pedestalHeight: string;
    pedestalBg: string;
    rankColor: string;
  }> = [
    {
      rank: 2,
      member: topThree[1],
      pedestalHeight: "h-28 sm:h-40",
      pedestalBg: "bg-[#26141b]",
      rankColor: "text-[#C8CDD3]",
    },
    {
      rank: 1,
      member: topThree[0],
      pedestalHeight: "h-36 sm:h-52",
      pedestalBg: "bg-[#4a3414]",
      rankColor: "text-[#E0B45A]",
    },
    {
      rank: 3,
      member: topThree[2],
      pedestalHeight: "h-24 sm:h-32",
      pedestalBg: "bg-[#241214]",
      rankColor: "text-[#CD8B5A]",
    },
  ];

  return (
    <section
      id="podium"
      aria-labelledby="podium-title"
      className="relative flex flex-col overflow-hidden bg-background lg:h-dvh"
    >
      {/* Full-section blurred red curtain fading seamlessly into Section 2 */}
      <div
        aria-hidden="true"
        className="theater-curtain-bg pointer-events-none absolute -inset-x-6 -top-6 bottom-0"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-6 pb-4 sm:px-6 lg:grid lg:min-h-0 lg:grid-cols-12 lg:gap-6 lg:pt-8 lg:pb-0">
        {/* Left 3/4: Title + Podium 1, 2, 3 flush to bottom on desktop */}
        <div className="flex flex-col justify-between lg:col-span-9 lg:min-h-0">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1
                id="podium-title"
                className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-4xl"
              >
                Panggung Juara Minggu Lalu
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>{scopeName}</span>
                <span aria-hidden="true">·</span>
                <span>{lastWeekRange}</span>
                {isDemo ? (
                  <Badge variant="secondary" className="text-xs">
                    Data demo
                  </Badge>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {punishmentEnabled ? (
                <a
                  href={`/spin${authQuery}`}
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "sm" }),
                    "min-h-10 gap-1.5 bg-card/85 text-xs",
                  )}
                >
                  <RotateCw className="size-3.5" aria-hidden="true" />
                  Spin Wheel
                </a>
              ) : null}
              <a
                href={`/settings${authQuery}`}
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "min-h-10 gap-1.5 bg-card/60 text-xs text-muted-foreground hover:text-foreground",
                )}
              >
                <Settings className="size-3.5" aria-hidden="true" />
                Pengaturan
              </a>

              {adminKey && availableGroups && availableGroups.length > 1 ? (
                <div className="flex items-center gap-2">
                  {isSwitchingGroup ? (
                    <Loader2
                      className="size-4 animate-spin text-primary"
                      aria-label="Memuat grup"
                    />
                  ) : null}
                  <Select
                    value={selectedScopeHash}
                    onValueChange={handleGroupChange}
                    disabled={isSwitchingGroup}
                  >
                    <SelectTrigger
                      aria-label="Pilih grup (Admin)"
                      className="min-h-10 min-w-44 bg-card/90 text-xs"
                    >
                      <SelectValue placeholder="Pilih grup">
                        {scopeName}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent align="end">
                      {availableGroups.map((group) => (
                        <SelectItem key={group.scopeHash} value={group.scopeHash}>
                          {group.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
            </div>
          </header>

          {/* Podium Stage Floor */}
          {topThree.length > 0 ? (
            <div className="mt-6 flex flex-1 items-end justify-center gap-2 sm:gap-6 lg:mt-0">
              {podiumSlots.map((slot) =>
                slot.member ? (
                  <div
                    key={slot.member.userHash}
                    className="flex w-1/3 max-w-[235px] min-w-0 flex-col items-center"
                  >
                    <KirbyMascot member={slot.member} rank={slot.rank} />
                    <div
                      className={cn(
                        "flex w-full flex-col items-center justify-between rounded-t-2xl px-2 py-3 text-center sm:px-3 sm:py-5",
                        slot.pedestalHeight,
                        slot.pedestalBg,
                      )}
                    >
                      <span
                        className={cn(
                          "font-heading text-xl font-bold tabular-nums sm:text-2xl",
                          slot.rankColor,
                        )}
                      >
                        #{slot.rank}
                      </span>
                      <div className="w-full space-y-0.5">
                        <p className="truncate text-sm font-semibold text-foreground sm:text-lg">
                          {slot.member.name}
                        </p>
                        <p className="text-xs tabular-nums text-muted-foreground sm:text-sm">
                          {slot.member.count} pesan
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    key={`empty-${slot.rank}`}
                    className="flex w-1/3 max-w-[235px] min-w-0 flex-col items-center opacity-50"
                  >
                    <div
                      className={cn(
                        "flex w-full flex-col items-center justify-center rounded-t-2xl px-2 py-3 text-center sm:px-3 sm:py-5",
                        slot.pedestalHeight,
                        slot.pedestalBg,
                      )}
                    >
                      <span className="font-heading text-lg text-muted-foreground sm:text-xl">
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
            <Card className="my-6 border-0 bg-card/85 shadow-none lg:my-auto">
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

        {/* Right 1/4: Final ranking (scrollable on desktop, expandable on mobile) */}
        <div className="flex flex-col lg:col-span-3 lg:min-h-0 lg:pb-6">
          <Card className="flex flex-1 flex-col border-0 bg-card/85 shadow-none lg:min-h-0">
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg">
                Final Ranking
              </CardTitle>
            </CardHeader>

            <CardContent
              data-lenis-prevent
              className="theater-scroll flex-1 pt-1 pb-4 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain"
            >
              {members.length > 0 ? (
                <ol
                  className="space-y-2.5"
                  aria-label="Final ranking minggu lalu"
                >
                  {members.map((member, index) => (
                    <li
                      key={member.userHash}
                      className={cn(
                        "items-center justify-between gap-3 py-0.5 text-sm",
                        !showAllRanking && index >= MOBILE_INITIAL_ITEMS
                          ? "hidden lg:flex"
                          : "flex",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums",
                            rankCircleClass(member.rank),
                          )}
                        >
                          {member.rank}
                        </span>
                        <span className="truncate text-foreground">
                          {member.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-right font-bold tabular-nums text-foreground">
                        {member.count}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="flex min-h-24 items-center justify-center text-center text-sm text-muted-foreground lg:h-full">
                  Belum ada peserta tercatat minggu lalu.
                </div>
              )}
            </CardContent>

            {hasMoreRanking ? (
              <CardFooter className="pt-0 pb-3 lg:hidden">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAllRanking((prev) => !prev)}
                  className="min-h-10 w-full gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  {showAllRanking ? (
                    <>
                      Sembunyikan
                      <ChevronUp className="size-4" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      Tampilkan semua ({members.length})
                      <ChevronDown className="size-4" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </CardFooter>
            ) : null}
          </Card>
        </div>
      </div>
    </section>
  );
}
