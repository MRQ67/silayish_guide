"use client"

import { useSyncExternalStore } from "react"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "@/components/theme-provider"
import { GlassButton } from "@/components/liquid-glass/glass-button"

const emptySubscribe = () => () => {}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { resolvedTheme, toggleTheme } = useTheme()
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false)

  if (!mounted) {
    return (
      <GlassButton
        type="button"
        aria-label="Toggle theme"
        size="md"
        material="clear"
        pull={false}
        className={`h-11 w-11 rounded-md border-border px-0 text-muted-foreground ${className}`}
        disabled
      >
        <span className="h-4 w-4" />
      </GlassButton>
    )
  }

  const isDark = resolvedTheme === "dark"

  return (
    <GlassButton
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Light mode" : "Dark mode"}
      data-testid="theme-toggle"
      size="md"
      material="tinted"
      pull={false}
      className={`h-11 w-11 gap-0 rounded-full border-0 bg-white/75 p-0 text-[#1a1a1a] shadow-md dark:bg-white/65 dark:text-[#1a1a1a] [&_svg]:size-5 ${className}`}
    >
      {isDark ? (
        <Sun className="h-5 w-5 transition-transform hover:rotate-45" aria-hidden="true" />
      ) : (
        <Moon className="h-5 w-5 transition-transform hover:-rotate-12" aria-hidden="true" />
      )}
    </GlassButton>
  )
}
