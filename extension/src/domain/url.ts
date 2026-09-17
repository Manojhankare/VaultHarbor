const IPV4 =
  /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d{1,2})\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d{1,2})$/;

/** Some runtimes keep brackets on IPv6 hostname; strip for comparisons. */
export function bareHostname(hostname: string): string {
  const h = hostname.toLowerCase();
  if (h.startsWith("[") && h.endsWith("]")) return h.slice(1, -1);
  return h;
}

export function normalizeUrl(input: string): URL | null {
  try {
    const trimmed = input.trim();
    if (!trimmed) return null;
    const withProtocol =
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? trimmed
        : `https://${trimmed}`;
    const url = new URL(withProtocol);
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

export function getOrigin(url: URL): string {
  return url.origin;
}

export function getHostname(url: URL): string {
  return bareHostname(url.hostname);
}

/** Port including defaults: http→80, https→443. */
export function effectivePort(url: URL): number {
  if (url.port) return Number(url.port);
  return url.protocol === "https:" ? 443 : 80;
}

export function isNonDefaultPort(url: URL): boolean {
  const port = effectivePort(url);
  if (url.protocol === "https:") return port !== 443;
  if (url.protocol === "http:") return port !== 80;
  return Boolean(url.port);
}

/** IPv4, IPv6, or localhost / *.localhost. */
export function isIpOrLocalhost(hostname: string): boolean {
  const host = bareHostname(hostname);
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (IPV4.test(host)) return true;
  // IPv6: contains colon
  if (host.includes(":")) return true;
  return false;
}

/** True when matching must compare ports (IP, localhost, or either side non-default). */
export function requiresPortMatch(saved: URL, page: URL): boolean {
  return (
    isIpOrLocalhost(getHostname(saved)) ||
    isIpOrLocalhost(getHostname(page)) ||
    isNonDefaultPort(saved) ||
    isNonDefaultPort(page)
  );
}

/** Compact host:port for display (IPv6-safe via URL.host). */
export function formatHostPort(url: URL): string {
  return url.host;
}

export function extractOriginFromPageUrl(pageUrl: string): string | null {
  try {
    return new URL(pageUrl).origin;
  } catch {
    return null;
  }
}

export function extractHostnameFromPageUrl(pageUrl: string): string | null {
  try {
    return bareHostname(new URL(pageUrl).hostname);
  } catch {
    return null;
  }
}
