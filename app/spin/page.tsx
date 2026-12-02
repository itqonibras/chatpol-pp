import { SpinWheelPage } from "@/components/spin-wheel-page";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { resolveRequestAccess } from "@/lib/access-token";
import { hasDatabase } from "@/lib/db";
import { getGroupSettings } from "@/lib/group-settings";
import { getDashboardStats } from "@/lib/stats";
import { getViolationRecords } from "@/lib/violations";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Spin Wheel Hukuman · Chatpol PP",
};

export default async function SpinPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string; admin?: string; scope?: string }>;
}) {
  const { t, admin, scope } = await searchParams;
  const dbEnabled = hasDatabase();
  const access = resolveRequestAccess({ token: t, admin, scope, dbEnabled });

  if (!access.ok) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-12">
        <Card className="w-full max-w-md border-border/70 bg-card text-center">
          <CardHeader>
            <CardTitle className="font-heading text-2xl">Akses Terbatas</CardTitle>
            <CardDescription>
              Buka Spin Wheel melalui tombol di grup LINE (!spin atau !chatpol).
            </CardDescription>
          </CardHeader>
        </Card>
      </main>
    );
  }

  const stats = await getDashboardStats({ scopeHash: access.scopeHash });
  if (!stats) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-12">
        <Card className="w-full max-w-md border-border/70 bg-card text-center">
          <CardHeader>
            <CardTitle className="font-heading text-2xl">Grup Tidak Ditemukan</CardTitle>
            <CardDescription>
              Pastikan kamu membuka link terbaru dari grup LINE.
            </CardDescription>
          </CardHeader>
        </Card>
      </main>
    );
  }

  const [settings, records] = await Promise.all([
    getGroupSettings(stats.scopeHash),
    getViolationRecords(stats.scopeHash),
  ]);

  const params = new URLSearchParams();
  if (access.accessToken) params.set("t", access.accessToken);
  if (access.adminKey) params.set("admin", access.adminKey);
  if (access.isAdmin && stats.scopeHash) params.set("scope", stats.scopeHash);
  const authQuery = params.toString() ? `?${params.toString()}` : "";

  return (
    <SpinWheelPage
      scopeName={stats.scopeName}
      complianceEnabled={settings.complianceEnabled}
      punishmentEnabled={settings.punishmentEnabled}
      punishments={settings.punishments}
      initialRecords={records}
      authQuery={authQuery}
      isDemo={stats.isDemo}
      isAdmin={access.isAdmin}
    />
  );
}
