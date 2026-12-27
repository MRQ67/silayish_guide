"use client"

import { useSyncExternalStore } from "react"
import { Globe } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { GlassButton } from "@/components/liquid-glass/glass-button"

const emptySubscribe = () => () => {}

export function LanguageToggle({ className = "" }: { className?: string }) {
  const { locale, toggleLocale } = useLanguage()
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false)

  if (!mounted) {
    return (
      <GlassButton
        type="button"
        aria-label="Toggle language"
        size="sm"
        material="clear"
        pull={false}
        className={`min-h-11 rounded-md border-border px-2.5 text-xs text-muted-foreground ${className}`}
        disabled
      >
        <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        <span>EN</span>
      </GlassButton>
    )
  }

  return (
    <GlassButton
      type="button"
      onClick={toggleLocale}
      aria-label={
        locale === "en" ? "ቋንቋ ወደ አማርኛ ቀይር" : "Switch language to English"
      }
      title={locale === "en" ? "አማርኛ (Amharic)" : "English"}
      data-testid="language-toggle"
      size="sm"
      material="tinted"
      pull={false}
      className={`h-11 w-11 gap-0 rounded-full border-0 bg-white/75 p-0 text-[#1a1a1a] shadow-md dark:bg-white/65 dark:text-[#1a1a1a] [&_svg]:size-5 ${className}`}
    >
      <Globe className="h-5 w-5" aria-hidden="true" />
    </GlassButton>
  )
}
