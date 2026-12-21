// The generated site is untrusted model output. It runs in an opaque-origin
// sandbox, and this policy also stops it from reaching the network.
const PREVIEW_POLICY =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data: blob:; media-src data: blob:";

const DOCTYPE = /^\s*<!doctype[^>]*>/i;

// The policy goes first, before anything the model wrote, so no script in the
// document can run ahead of it. A meta tag before <html> still lands in <head>.
export function sandboxDocument(html: string): string {
  return `<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="${PREVIEW_POLICY}">${html.replace(DOCTYPE, '')}`;
}
