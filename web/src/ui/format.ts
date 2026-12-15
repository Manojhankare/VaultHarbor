/** Hostname only when the value is a URL. Never includes userinfo. */
export function displayUri(uri: string): string {
  const trimmed = uri.trim();
  if (!trimmed) return "";
  if (!/^[a-z][a-z\d+.-]*:/i.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    return url.hostname || trimmed;
  } catch {
    return trimmed;
  }
}

export function formatUpdated(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function loginCountLabel(count: number): string {
  return count === 1 ? "1 login" : `${count} logins`;
}
