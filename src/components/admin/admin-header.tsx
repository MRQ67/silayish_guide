import Link from "next/link"
import { logoutAction } from "@/app/admin/actions"
import { Button } from "@/components/ui/button"
import { GlassButton } from "@/components/liquid-glass/glass-button"
import { createClient } from "@/lib/supabase/server"
import { cn } from "@/lib/utils"

export interface AdminHeaderProps {
  userEmail?: string
  openReportsCount?: number
  activeSection?: "locations" | "categories" | "reports" | "paths"
}

export async function AdminHeader({
  userEmail,
  openReportsCount,
  activeSection,
}: AdminHeaderProps) {
  let count = openReportsCount
  if (count === undefined) {
    try {
      const supabase = await createClient()
      const { count: c } = await supabase
        .from("feedback_reports")
        .select("*", { count: "exact", head: true })
        .eq("status", "open")
      count = c ?? 0
    } catch {
      count = 0
    }
  }

  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link
          href="/admin/locations"
          className="mr-auto flex items-center gap-2 text-lg font-bold tracking-tight text-foreground hover:opacity-85"
        >
          <span
            aria-hidden="true"
            className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"
          >
            <span className="text-xs font-bold">D</span>
            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full border-2 border-card bg-amber" />
          </span>
          <span>Campus Guide Admin</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {userEmail && (
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {userEmail}
            </span>
          )}
          <GlassButton asChild size="sm" material="clear" pull={false} className="min-h-11 rounded-md px-2 text-xs text-muted-foreground">
            <Link href="/" target="_blank">View Map ↗</Link>
          </GlassButton>
          <form action={logoutAction}>
            <Button variant="outline" size="sm" type="submit" className="min-h-11">
              Sign out
            </Button>
          </form>
        </div>

        <nav
          className="order-last flex w-full items-center gap-1.5 overflow-x-auto text-xs font-medium md:order-none md:w-auto md:flex-1 md:justify-center md:overflow-visible"
          aria-label="Admin navigation"
        >
            <GlassButton
              asChild
              size="sm"
              material={activeSection === "locations" ? "tinted" : "clear"}
              pull={false}
              className={cn(
                "min-h-11 shrink-0 rounded-md px-2.5 text-xs",
                activeSection === "locations"
                  ? "border-primary bg-primary/10 font-semibold text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <Link href="/admin/locations">Locations</Link>
            </GlassButton>
            <GlassButton
              asChild
              size="sm"
              material={activeSection === "categories" ? "tinted" : "clear"}
              pull={false}
              className={cn(
                "min-h-11 shrink-0 rounded-md px-2.5 text-xs",
                activeSection === "categories"
                  ? "border-primary bg-primary/10 font-semibold text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <Link href="/admin/categories">Categories</Link>
            </GlassButton>
            <GlassButton
              asChild
              size="sm"
              material={activeSection === "paths" ? "tinted" : "clear"}
              pull={false}
              className={cn(
                "min-h-11 shrink-0 rounded-md px-2.5 text-xs",
                activeSection === "paths"
                  ? "border-primary bg-primary/10 font-semibold text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <Link href="/admin/paths">Paths</Link>
            </GlassButton>
            <GlassButton
              asChild
              size="sm"
              material={activeSection === "reports" ? "tinted" : "clear"}
              pull={false}
              className={cn(
                "min-h-11 shrink-0 gap-1.5 rounded-md px-2.5 text-xs",
                activeSection === "reports"
                  ? "border-primary bg-primary/10 font-semibold text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <Link href="/admin/reports">
              <span>Reports</span>
              {typeof count === "number" && (
                <span
                  data-testid="open-reports-count"
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                    count > 0
                      ? "bg-amber font-bold text-amber-contrast"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {count}
                </span>
              )}
              </Link>
            </GlassButton>
        </nav>
      </div>
    </header>
  )
}
