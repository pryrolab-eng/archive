import React from "react"
import { cn } from "@/lib/utils"

interface UserAvatarProps {
  user: {
    name?: string | null
    email: string
    avatar?: string | null
  }
  className?: string
  size?: "sm" | "md" | "lg" | "xl"
}

export function UserAvatar({ user, className, size = "md" }: UserAvatarProps) {
  const [error, setError] = React.useState(false)

  const sizeClasses = {
    sm: "h-6 w-6 text-[10px]",
    md: "h-8 w-8 text-xs",
    lg: "h-10 w-10 text-sm",
    xl: "h-24 w-24 text-2xl",
  }

  const initials = user.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : user.email[0].toUpperCase()

  const showFallback = !user.avatar || error

  return (
    <div
      className={cn(
        "relative flex shrink-0 overflow-hidden rounded border border-zinc-200 transition-colors",
        sizeClasses[size],
        showFallback && "bg-primary text-white font-black items-center justify-center border-none",
        className
      )}
    >
      {!showFallback ? (
        <img
          src={user.avatar!}
          alt={user.name || user.email}
          className="h-full w-full object-cover"
          onError={() => setError(true)}
        />
      ) : (
        <span className="select-none tracking-tighter">{initials}</span>
      )}
    </div>
  )
}
