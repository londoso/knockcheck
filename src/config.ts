// Build the public receiver URL that a visit QR encodes. The worker shows this
// QR at the door and the resident scans it; it carries only the opaque token.
export function validateUrl(token: string): string {
  return `${window.location.origin}/v/${encodeURIComponent(token)}`
}
