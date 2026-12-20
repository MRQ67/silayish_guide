"use client"

import { useActionState } from "react"
import { useSearchParams } from "next/navigation"
import { loginAction } from "@/app/admin/actions"
import { Button } from "@/components/ui/button"
import { GlassInput } from "@/components/liquid-glass/glass-input"

export function LoginForm() {
  const searchParams = useSearchParams()
  const errorParam = searchParams.get("error")
  const [state, formAction, isPending] = useActionState(loginAction, null)

  const errorMessage =
    state?.error ||
    (errorParam === "not_authorized"
      ? "You are not authorized to access the admin area."
      : null)

  return (
    <form action={formAction} className="space-y-4">
      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      )}
      <div>
        <label
          htmlFor="email"
          className="block text-sm font-medium text-foreground"
        >
          Email address
        </label>
        <GlassInput
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="mt-1 w-full"
          placeholder="admin@example.com"
        />
      </div>
      <div>
        <label
          htmlFor="password"
          className="block text-sm font-medium text-foreground"
        >
          Password
        </label>
        <GlassInput
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="mt-1 w-full"
        />
      </div>
      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  )
}
