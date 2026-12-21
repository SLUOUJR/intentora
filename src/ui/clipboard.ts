// navigator.clipboard exists only in secure contexts; a phone opening the dev
// server by its private-network address over plain HTTP needs the legacy path.
export async function copyText(text: string): Promise<boolean> {
  if (window.isSecureContext && 'clipboard' in navigator) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the legacy path, which some embedded browsers still allow.
    }
  }
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  // iOS Safari copies only a focused field with an explicit selection range.
  area.focus();
  area.select();
  area.setSelectionRange(0, text.length);
  let copied: boolean;
  try {
    // Deprecated, but the only option without the Clipboard API.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  area.remove();
  previousFocus?.focus();
  return copied;
}
