import { cn } from "@/lib/utils";

export function TopNav({
  active,
  authQuery = "",
  showSpin = true,
}: {
  active: "dashboard" | "spin" | "settings";
  authQuery?: string;
  showSpin?: boolean;
}) {
  const items: Array<{
    id: "dashboard" | "spin" | "settings";
    label: string;
    href: string;
  }> = [
    { id: "dashboard", label: "Dashboard", href: `/${authQuery}` },
    ...(showSpin
      ? [{ id: "spin" as const, label: "Spin Wheel", href: `/spin${authQuery}` }]
      : []),
    { id: "settings", label: "Pengaturan", href: `/settings${authQuery}` },
  ];

  return (
    <nav
      aria-label="Navigasi utama"
      className="pointer-events-none fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-center px-4"
    >
      <div className="pointer-events-auto flex items-center gap-6 text-sm">
        {items.map((item) => {
          const isActive = active === item.id;
          return (
            <a
              key={item.id}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "py-1.5 transition-colors",
                isActive
                  ? "font-semibold text-primary"
                  : "text-foreground/70 hover:text-foreground",
              )}
            >
              {item.label}
            </a>
          );
        })}
      </div>
    </nav>
  );
}
