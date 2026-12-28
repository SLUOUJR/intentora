import { randomBytes } from 'node:crypto';

const TTL_MS = 60 * 60 * 1000;
const PER_USER = 5;
// Previews sit in memory, so many accounts together must not fill it.
const MAX_TOTAL_CHARACTERS = 128 * 1024 * 1024;
// Uploaded images are embedded in the page, so this follows the project size limit.
export const MAX_PREVIEW_BYTES = 12 * 1024 * 1024;

interface Preview {
  userId: string;
  html: string;
  expiresAt: number;
}

// Generated sites are served from their own URL so they get their own policy
// instead of inheriting the editor's strict one. They live in memory only.
export class PreviewStore {
  private readonly previews = new Map<string, Preview>();

  constructor(private readonly now: () => number = Date.now) {}

  put(userId: string, html: string): string {
    this.prune();
    const mine = [...this.previews.entries()].filter(([, preview]) => preview.userId === userId);
    for (const [id] of mine.slice(0, Math.max(0, mine.length - PER_USER + 1))) this.previews.delete(id);
    const id = randomBytes(18).toString('base64url');
    let total = html.length;
    for (const preview of this.previews.values()) total += preview.html.length;
    for (const [oldest, preview] of this.previews) {
      if (total <= MAX_TOTAL_CHARACTERS) break;
      total -= preview.html.length;
      this.previews.delete(oldest);
    }
    this.previews.set(id, { userId, html, expiresAt: this.now() + TTL_MS });
    return id;
  }

  get(userId: string, id: string): string | null {
    const preview = this.previews.get(id);
    if (!preview || preview.userId !== userId || preview.expiresAt <= this.now()) return null;
    return preview.html;
  }

  private prune(): void {
    const now = this.now();
    for (const [id, preview] of this.previews) if (preview.expiresAt <= now) this.previews.delete(id);
  }
}

export const PREVIEW_POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  'img-src data: blob:',
  'media-src data: blob:',
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
  'sandbox allow-scripts',
].join('; ');
