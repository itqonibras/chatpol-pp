"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { PodiumMember } from "@/lib/stats";
import { cn } from "@/lib/utils";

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
      width={44}
      height={26}
      className="mx-auto mb-1"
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
  const avatarSize = isFirst ? "size-24 sm:size-28" : "size-20 sm:size-24";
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
    <div className="relative flex flex-col items-center select-none pb-5">
      {/* Floating upper body: crown + circular PP + round Kirby hands */}
      <div className="mascot-body relative z-10 flex flex-col items-center">
        {isFirst ? <CrownSvg /> : <div className="h-[30px]" aria-hidden="true" />}

        <div className="relative flex items-center justify-center">
          {/* Left round hand BEHIND the photo (z-0) for facing-left depth */}
          <span
            aria-hidden="true"
            className={cn(
              "mascot-hand-left absolute -left-2.5 top-[56%] z-0 h-5 w-6 rounded-full",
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
            <AvatarFallback className="bg-[#31121b] text-lg font-semibold text-[#faf3ea]">
              {initials(member.name)}
            </AvatarFallback>
          </Avatar>

          {/* Right round hand IN FRONT of the photo edge (z-20) */}
          <span
            aria-hidden="true"
            className={cn(
              "mascot-hand-right absolute -right-2 top-[58%] z-20 h-5 w-6 rounded-full",
              limbColor,
            )}
          />
        </div>
      </div>

      {/* Planted Kirby round feet resting directly on top of the podium (slightly separated from body) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/2 flex -translate-x-1/2 items-end gap-5"
      >
        {/* Left foot behind */}
        <span className={cn("z-0 h-4 w-7 rounded-full", backLimbColor)} />
        {/* Right foot in front */}
        <span className={cn("z-20 h-4 w-7 rounded-full", limbColor)} />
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
  const topThree = members.slice(0, 3);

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
      pedestalHeight: "h-32 sm:h-40",
      pedestalBg: "bg-[#26141b]",
      rankColor: "text-[#C8CDD3]",
    },
    {
      rank: 1,
      member: topThree[0],
      pedestalHeight: "h-44 sm:h-52",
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
      className="relative flex min-h-dvh flex-col overflow-hidden bg-background lg:h-dvh"
    >
      {/* Full-section blurred red curtain fading seamlessly into Section 2 */}
      <div
        aria-hidden="true"
        className="theater-curtain-bg pointer-events-none absolute -inset-x-6 -top-6 bottom-0"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 pt-6 pb-0 sm:px-6 lg:grid lg:min-h-0 lg:grid-cols-12 lg:gap-6 lg:pt-8">
        {/* Left 3/4: Title + Podium 1, 2, 3 flush to bottom */}
        <div className="flex flex-col justify-between lg:col-span-9 lg:min-h-0">
          <header>
            <h1
              id="podium-title"
              className="font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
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
          </header>

          {/* Podium Stage Floor flush to bottom edge of Section 1 */}
          {topThree.length > 0 ? (
            <div className="mt-8 flex flex-1 items-end justify-center gap-3 sm:gap-6 lg:mt-0">
              {podiumSlots.map((slot) =>
                slot.member ? (
                  <div
                    key={slot.member.userHash}
                    className="flex w-1/3 max-w-[235px] flex-col items-center"
                  >
                    <KirbyMascot member={slot.member} rank={slot.rank} />
                    <div
                      className={cn(
                        "flex w-full flex-col items-center justify-between rounded-t-2xl px-3 py-5 text-center",
                        slot.pedestalHeight,
                        slot.pedestalBg,
                      )}
                    >
                      <span
                        className={cn(
                          "font-heading text-2xl font-bold tabular-nums",
                          slot.rankColor,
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
                    className="flex w-1/3 max-w-[235px] flex-col items-center opacity-50"
                  >
                    <div
                      className={cn(
                        "flex w-full flex-col items-center justify-center rounded-t-2xl px-3 py-5 text-center",
                        slot.pedestalHeight,
                        slot.pedestalBg,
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
            <Card className="my-auto border-0 bg-card/85 shadow-none">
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

        {/* Right 1/4: Simple borderless scrollable Final ranking card */}
        <div className="flex flex-col pb-6 lg:col-span-3 lg:min-h-0">
          <Card className="flex flex-1 flex-col border-0 bg-card/85 shadow-none lg:min-h-0">
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg">
                Final ranking
              </CardTitle>
            </CardHeader>

            <CardContent
              data-lenis-prevent
              className="theater-scroll flex-1 overflow-y-auto overscroll-contain pt-1 pb-4 lg:min-h-0"
            >
              {members.length > 0 ? (
                <ol
                  className="space-y-2.5"
                  aria-label="Final ranking minggu lalu"
                >
                  {members.map((member) => (
                    <li
                      key={member.userHash}
                      className="flex items-center justify-between gap-3 py-0.5 text-sm"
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
                <div className="flex h-full min-h-32 items-center justify-center text-center text-sm text-muted-foreground">
                  Belum ada peserta tercatat minggu lalu.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
