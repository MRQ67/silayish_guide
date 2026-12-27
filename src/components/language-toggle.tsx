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
      material="clear"
      pull={false}
      className={`h-11 w-11 rounded-full bg-white/80 p-0 text-[#1a1a1a] shadow-md backdrop-blur-md dark:bg-white/20 dark:text-[#f5f5f0] ${className}`}
    >
      <Globe className="h-5 w-5" aria-hidden="true" />
      <span className="sr-only" lang={locale === "en" ? "am" : "en"}>
        {locale === "en" ? "አማ" : "EN"}
      </span>
    </GlassButton>
  )
}
