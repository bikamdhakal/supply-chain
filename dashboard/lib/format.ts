/** Small display-formatting helpers, safe to use on server or client. */

/** Shorten a 0x hash for display: 0x9591b9…ff41 */
export function shortHash(hex: string, lead = 6, tail = 4): string {
  if (!hex || hex.length < lead + tail + 3) return hex;
  return `${hex.slice(0, 2 + lead)}…${hex.slice(-tail)}`;
}

/** "21 May 2026, 14:27" */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/** "21 May 2026" */
export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}
