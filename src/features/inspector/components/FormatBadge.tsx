type InputFormat = "base64url" | "hex" | "cbor" | "json"

interface FormatBadgeProps {
  format: InputFormat | null
}

export function FormatBadge({ format }: FormatBadgeProps) {
  return format ? <span className="font-mono text-xs text-primary">{format}</span> : null
}
