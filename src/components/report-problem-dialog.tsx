"use client"

import { useEffect, useId, useRef, useState } from "react"
import { AlertCircle, CheckCircle2, Flag, Loader2, X } from "lucide-react"
import { submitReportAction } from "@/app/actions/report"
import { GlassButton } from "@/components/liquid-glass/glass-button"
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
  GlassDialogTrigger,
} from "@/components/liquid-glass/glass-dialog"

export interface ReportProblemDialogProps {
  locationId: string
  locationName: string
  className?: string
  variant?: "default" | "figma"
}

export function ReportProblemDialog({
  locationId,
  locationName,
  className = "",
  variant = "default",
}: ReportProblemDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [message, setMessage] = useState("")
  const [honeypot, setHoneypot] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const textareaId = useId()
  const honeypotId = useId()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const successButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return
    if (isSuccess) successButtonRef.current?.focus()
    else textareaRef.current?.focus()
  }, [isOpen, isSuccess])

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (open) {
      setErrorMessage(null)
      return
    }
    if (isSuccess) {
      setMessage("")
      setHoneypot("")
      setIsSuccess(false)
    }
    setErrorMessage(null)
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return
    setIsSubmitting(true)
    setErrorMessage(null)
    try {
      const result = await submitReportAction({
        location_id: locationId,
        message,
        website: honeypot,
      })
      if (result.success) {
        setIsSuccess(true)
        setMessage("")
        setHoneypot("")
      } else {
        setErrorMessage(result.error || "We couldn't submit your report right now. Please try again later.")
      }
    } catch {
      setErrorMessage("We couldn't submit your report right now. Please try again later.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className={className}>
      <GlassDialog open={isOpen} onOpenChange={handleOpenChange}>
        <GlassDialogTrigger asChild onClick={(event) => event.stopPropagation()}>
          {variant === "figma" ? (
            <GlassButton
              type="button"
              material="tinted"
              pull={false}
              className="figma-olive-btn flex h-14 w-full items-center justify-center gap-3 rounded-full border-0 px-6 text-[15px] font-medium text-white [&_svg]:size-5"
              aria-expanded={isOpen}
            >
              <Flag className="h-5 w-5 text-white" aria-hidden="true" />
              <span>Report a problem</span>
            </GlassButton>
          ) : (
            <GlassButton
              type="button"
              size="sm"
              material="clear"
              pull={false}
              className="min-h-11 rounded-md px-2 text-xs text-muted-foreground"
              aria-expanded={isOpen}
            >
              <Flag className="h-3 w-3" aria-hidden="true" />
              <span>Report a problem</span>
            </GlassButton>
          )}
        </GlassDialogTrigger>

        <GlassDialogContent className="w-[min(28rem,calc(100vw-2rem))]">
          <GlassDialogTitle>Report a problem</GlassDialogTitle>
          <GlassDialogDescription>
            Help us improve accuracy for <span className="font-medium text-foreground">{locationName}</span>.
          </GlassDialogDescription>

          {isSuccess ? (
            <div className="flex flex-col items-center py-2 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h4 className="mt-3 text-sm font-semibold text-foreground">Thank you for your report!</h4>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                Our campus administration team will review your feedback and update location details as needed.
              </p>
              <GlassDialogFooter stack className="w-full">
                <GlassDialogClose ref={successButtonRef} className="min-h-11">Done</GlassDialogClose>
              </GlassDialogFooter>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex min-h-0 flex-col gap-3">
              {errorMessage && (
                <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="hidden" aria-hidden="true">
                <label htmlFor={honeypotId}>Website</label>
                <input
                  id={honeypotId}
                  type="text"
                  name="website"
                  value={honeypot}
                  onChange={(event) => setHoneypot(event.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor={textareaId} className="text-xs font-medium text-foreground">Describe the problem</label>
                <textarea
                  id={textareaId}
                  ref={textareaRef}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  maxLength={1000}
                  rows={4}
                  required
                  placeholder="e.g. Building entrance is under renovation, incorrect room number, updated operating hours..."
                  className="w-full rounded-lg border border-input bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Max 1000 characters</span>
                  <span className={message.length >= 1000 ? "font-semibold text-destructive" : ""}>{message.length} / 1000</span>
                </div>
              </div>

              <GlassDialogFooter>
                <GlassDialogClose type="button" disabled={isSubmitting} className="min-h-11">Cancel</GlassDialogClose>
                <GlassDialogClose
                  ref={successButtonRef}
                  type="submit"
                  variant="solid"
                  disabled={isSubmitting || message.trim().length === 0}
                  className="min-h-11 disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{isSubmitting ? "Submitting..." : "Submit report"}</span>
                </GlassDialogClose>
              </GlassDialogFooter>
            </form>
          )}
          <GlassDialogClose aria-label="Close dialog" className="absolute top-3 right-3 size-9 p-0">
            <X className="size-4" />
          </GlassDialogClose>
        </GlassDialogContent>
      </GlassDialog>
    </div>
  )
}
