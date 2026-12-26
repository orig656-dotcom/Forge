/** Result of a share attempt: native share sheet, clipboard copy, or failure. */
export type ShareResult = 'shared' | 'copied' | 'failed';

/**
 * Share Hebrew text with no server and no links: tries the native share sheet
 * (navigator.share) when available, otherwise copies to the clipboard.
 * A cancelled/failed native share does not fall through to the clipboard —
 * the user explicitly dismissed it.
 */
export async function shareText({ title, text }: { title?: string; text: string }): Promise<ShareResult> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch {
      return 'failed';
    }
  }
  try {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return 'failed';
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** Hebrew feedback label for a share result, shown next to the share button. */
export function shareResultLabel(result: ShareResult): string {
  switch (result) {
    case 'shared':
      return 'שותף בהצלחה';
    case 'copied':
      return 'הטקסט הועתק — אפשר להדביק אותו בכל מקום';
    case 'failed':
      return 'השיתוף נכשל — נסו שוב';
  }
}
