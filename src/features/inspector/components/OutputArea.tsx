import { diagnostic } from "@/inspector/lib/diagnostics"
import { useState, type ReactNode } from "react"
import { Braces, Check, Copy, TriangleAlert } from "lucide-react"
import type { DecodeResult, PayloadType } from "@/inspector/lib/types"
import { preprocessForTree } from "@/inspector/lib/tree-preprocess"
import { DecodeTreeView } from "@/inspector/components/DecodeTreeView"
import { Button } from "@/inspector/components/ui/button"
import { payloadTypeLabel } from "@/inspector/lib/payload-type-detection"
import { cn } from "../../../lib/utils"

type DetectedType = PayloadType | "publicKeyCredential"

interface OutputAreaProps {
  decodeResult: DecodeResult | null
  detectedType: DetectedType | null
}

function CopyAllButton({ tree }: { tree: Record<string, unknown> }) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(tree, null, 2))
      setCopyError(false)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { setCopyError(true) }
  }

  return (
    <div className="flex flex-col items-start gap-1">
    <Button variant="outline" size="sm" onClick={handleCopy} className="gap-1.5">
      {copied ? (
        <><Check className="size-3.5 text-success" />Copied</>
      ) : (
        <><Copy className="size-3.5" />Copy all</>
      )}
    </Button>
    {copyError && <p id="payload-error" role="alert" className="text-xs text-destructive">Copy failed. Select the output and copy it manually.</p>}
    </div>
  )
}
interface OutputShellProps {
  children: ReactNode
  badge?: ReactNode
  actions?: ReactNode
  tone?: "default" | "error"
}

function OutputShell({ children, badge, actions, tone = "default" }: OutputShellProps) {
  return (
    <section
      aria-labelledby="output-heading"
      className={cn(
        "overflow-hidden rounded-lg border bg-card",
        tone === "error" ? "border-destructive/40" : "border-border"
      )}
    >
      <div className="flex min-h-[61px] flex-wrap items-center justify-between gap-2 border-b border-border/60 px-3 py-2 sm:px-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Braces className="size-4 text-muted-foreground" aria-hidden="true" />
          <h2 id="output-heading" className="text-sm font-medium">
            Result
          </h2>
          {badge}
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}

export function OutputArea({ decodeResult, detectedType }: OutputAreaProps) {
  const [encoding, setEncoding] = useState<"hex" | "base64url">("hex")
  const [expansion, setExpansion] = useState<{ all?: boolean; key: number }>({ key: 0 })
  if (!decodeResult) {
    return (
      <OutputShell>
        <p className="px-4 py-4 text-sm text-muted-foreground lg:min-h-64">
          Decoded fields appear here as you type.
        </p>
      </OutputShell>
    )
  }

  if (!decodeResult.ok) {
    return (
      <OutputShell tone="error">
        <div className="flex gap-3 px-4 py-5">
          <span className="mt-0.5 shrink-0 text-destructive">
            <TriangleAlert className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p id="payload-error" role="alert" className="text-sm font-medium text-destructive">{diagnostic(decodeResult.error)}</p>
            {decodeResult.suggestion && (
              <p className="mt-1 text-sm text-pretty text-muted-foreground">{diagnostic(decodeResult.suggestion)}</p>
            )}
          </div>
        </div>
      </OutputShell>
    )
  }

  const { tree } = preprocessForTree(decodeResult, encoding)
  const auth = decodeResult.type === 'authenticatorData' ? decodeResult.data
    : decodeResult.type === 'attestationObject' ? decodeResult.data.authData
    : decodeResult.type === 'assertion' ? decodeResult.data.authenticatorData
    : decodeResult.type === 'publicKeyCredential' ? decodeResult.data.response.authenticatorData ?? decodeResult.data.response.attestationObject?.authData : undefined
  const client = decodeResult.type === 'clientDataJSON' ? decodeResult.data
    : decodeResult.type === 'assertion' ? decodeResult.data.clientDataJSON
    : decodeResult.type === 'publicKeyCredential' ? decodeResult.data.response.clientDataJSON : undefined

  return (
    <OutputShell
      badge={
        detectedType && (
          <span className="break-all font-mono text-xs text-primary">
            {payloadTypeLabel(detectedType)}
          </span>
        )
      }
      actions={<div className="grid w-full grid-cols-2 items-center justify-items-start gap-y-1 sm:flex sm:w-auto sm:flex-wrap sm:gap-x-2">
        <label className="text-sm text-muted-foreground">Bytes <select aria-label="Byte format" value={encoding} onChange={e => setEncoding(e.target.value as "hex" | "base64url")}><option>hex</option><option>base64url</option></select></label>
        <div className="col-span-2 flex items-center sm:contents">
          <Button variant="ghost" size="sm" onClick={() => setExpansion(v => ({ all: true, key: v.key + 1 }))}>Expand all</Button>
          <Button variant="ghost" size="sm" onClick={() => setExpansion(v => ({ all: false, key: v.key + 1 }))}>Collapse all</Button>
        </div>
        <div className="col-start-2 row-start-1 justify-self-end"><CopyAllButton tree={tree} /></div>
      </div>}
    >
      {(auth || client) && <dl className="flex flex-wrap gap-x-6 gap-y-2 border-b border-border px-4 py-3 text-xs">
        {client && <div><dt className="text-muted-foreground">Origin · ceremony</dt><dd className="break-all">{client.origin} · {client.type}</dd></div>}
        {auth && <><div><dt className="text-muted-foreground">Counter</dt><dd>{auth.signCount}</dd></div><div><dt className="text-muted-foreground">Active flags</dt><dd>{Object.entries(auth.flags).filter(([key, value]) => key !== 'rawByte' && value === true).map(([key]) => key.toUpperCase()).join(' · ') || 'None'}</dd></div></>}
      </dl>}
      <div className="overflow-x-auto px-3 py-3 sm:px-4">
        <DecodeTreeView key={expansion.key} tree={tree} expandAll={expansion.all} />
      </div>
    </OutputShell>
  )
}
