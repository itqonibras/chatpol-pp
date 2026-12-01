import { AnalyticsSection } from "@/components/analytics-section";
import { PodiumStage } from "@/components/podium-stage";
import { SmoothSectionScroller } from "@/components/smooth-section-scroller";
import { getDashboardStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const { week } = await searchParams;
  const stats = await getDashboardStats(week);

  return (
    <main id="main-content">
      <SmoothSectionScroller />
      <PodiumStage
        scopeName={stats.scopeName}
        lastWeekRange={stats.lastWeekRange}
        members={stats.lastWeekMembers}
        isDemo={stats.isDemo}
      />
      <AnalyticsSection stats={stats} />
    </main>
  );
}
