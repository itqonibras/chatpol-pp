import { AnalyticsSection } from "@/components/analytics-section";
import { PodiumStage } from "@/components/podium-stage";
import { SmoothSectionScroller } from "@/components/smooth-section-scroller";
import { TopNav } from "@/components/top-nav";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isValidAdminKey, verifyDashboardToken } from "@/lib/access-token";
import { hasDatabase } from "@/lib/db";
import { getDashboardStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

function AccessDenied({ reason }: { reason: "missing" | "invalid" | "expired" | "not_found" }) {
  const description =
    reason === "expired"
      ? "Link dashboard ini sudah kedaluwarsa. Ketik !chatpol di grup LINE untuk mendapatkan link baru."
      : "Dashboard hanya bisa dibuka melalui tombol Lihat Detail dari grup LINE.";

  return (
    <main
      id="main-content"
      className="flex min-h-dvh items-center justify-center bg-background px-4 py-12"
    >
      <Card className="w-full max-w-md border-border/70 bg-card text-center">
        <CardHeader>
          <CardTitle className="font-heading text-2xl">Akses Terbatas</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Chatpol PP
        </CardContent>
      </Card>
    </main>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ week?: string; t?: string; admin?: string; scope?: string }>;
}) {
  const { week, t, admin, scope } = await searchParams;
  const dbEnabled = hasDatabase();
  const isAdmin = isValidAdminKey(admin);

  let requestedScope: string | undefined;
  let accessToken: string | undefined;

  if (dbEnabled && !isAdmin) {
    const verified = verifyDashboardToken(t);
    if (!verified.ok) {
      return <AccessDenied reason={verified.reason} />;
    }
    requestedScope = verified.scopeHash;
    accessToken = t;
  } else if (isAdmin && scope) {
    requestedScope = scope;
  }

  const stats = await getDashboardStats({
    weekKey: week,
    scopeHash: requestedScope,
    includeGroupList: isAdmin,
  });

  if (!stats) {
    return <AccessDenied reason="not_found" />;
  }

  const navParams = new URLSearchParams();
  if (accessToken) navParams.set("t", accessToken);
  if (isAdmin && admin) navParams.set("admin", admin);
  if (isAdmin && stats.scopeHash) navParams.set("scope", stats.scopeHash);
  const authQuery = navParams.toString() ? `?${navParams.toString()}` : "";

  return (
    <main id="main-content">
      <TopNav
        active="dashboard"
        authQuery={authQuery}
        showSpin={stats.complianceEnabled && stats.punishmentEnabled}
      />
      <SmoothSectionScroller />
      <PodiumStage
        scopeName={stats.scopeName}
        lastWeekRange={stats.lastWeekRange}
        members={stats.lastWeekMembers}
        isDemo={stats.isDemo}
        adminKey={isAdmin ? admin : undefined}
        selectedScopeHash={stats.scopeHash}
        availableGroups={stats.availableGroups}
      />
      <AnalyticsSection
        stats={stats}
        accessToken={accessToken}
        adminKey={isAdmin ? admin : undefined}
        selectedScopeHash={isAdmin ? stats.scopeHash : undefined}
      />
    </main>
  );
}
