import { GlassButton, type GlassButtonProps } from "@/components/liquid-glass/glass-button"
import { cn } from "@/lib/utils"

type ButtonVariant = "default" | "outline" | "secondary" | "ghost" | "destructive" | "link"
type ButtonSize = "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg"

export type ButtonProps = Omit<GlassButtonProps, "material" | "size"> & {
  variant?: ButtonVariant
  size?: ButtonSize
}

const sizes: Record<ButtonSize, string> = {
  default: "min-h-10 px-3 text-sm",
  xs: "min-h-9 px-2.5 text-xs",
  sm: "min-h-10 px-3 text-xs",
  lg: "min-h-11 px-4 text-sm",
  icon: "size-10 p-0",
  "icon-xs": "size-9 p-0",
  "icon-sm": "size-10 p-0",
  "icon-lg": "size-11 p-0",
}

const variants: Record<ButtonVariant, { material: "clear" | "tinted"; className: string }> = {
  default: { material: "tinted", className: "border-primary bg-primary text-primary-foreground hover:bg-primary/85" },
  outline: { material: "clear", className: "border-border bg-card text-foreground hover:bg-muted" },
  secondary: { material: "tinted", className: "border-secondary bg-secondary text-secondary-foreground hover:bg-secondary/85" },
  ghost: { material: "clear", className: "border-transparent bg-transparent text-foreground shadow-none hover:bg-muted" },
  destructive: { material: "tinted", className: "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20" },
  link: { material: "clear", className: "border-transparent bg-transparent text-primary shadow-none underline-offset-4 hover:underline" },
}

/** Shared button API backed by the Liquid Glass kit, preserving the app's variants and sizes. */
export function Button({ variant = "default", size = "default", className, ...props }: ButtonProps) {
  const look = variants[variant]
  return (
    <GlassButton
      data-slot="button"
      size="sm"
      material={look.material}
      className={cn("rounded-lg", sizes[size], look.className, className)}
      {...props}
    />
  )
}

export function buttonVariants({ variant = "default", size = "default", className }: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cn("rounded-lg", sizes[size], variants[variant].className, className)
}
