import Link from "next/link"
import { cn } from "@/lib/utils"

export interface BrandLogoProps {
  className?: string
  onClick?: () => void
}

/**
 * Exact Figma wordmark for DDU Asgobñi:
 * "DDU" in Inria Serif (#0C6300) tucked over "Asgobñi" in Italiana (#FFFFFF).
 */
export function BrandLogo({ className, onClick }: BrandLogoProps) {
  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label="DDU Asgobñi Home"
      className={cn(
        "group relative inline-flex flex-col items-start leading-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg",
        className
      )}
    >
      {/* Subtle soft backdrop glow matching Figma's blurred halo behind the wordmark */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-3 -inset-y-1.5 rounded-2xl bg-black/15 blur-[6px]"
      />
      <span className="figma-logo-sub relative z-10 ml-4 -mb-2 text-[15px] sm:ml-6 sm:-mb-3 sm:text-[22px] tracking-[0.02em] font-normal">
        DDU
      </span>
      <span className="figma-logo-text relative z-10 text-[34px] sm:text-[52px] tracking-[0.01em] font-normal leading-[0.95]">
        Asgobñi
      </span>
    </Link>
  )
}
