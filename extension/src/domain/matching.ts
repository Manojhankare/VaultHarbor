import { isPublicSuffixOnly } from "./public-suffix";
import {
  normalizeUrl,
  getHostname,
  effectivePort,
  requiresPortMatch,
} from "./url";
import type { LoginItem } from "../vault/vault-types";

function hostsMatch(savedHost: string, pageHost: string): boolean {
  if (savedHost === pageHost) return true;
  return pageHost.endsWith(`.${savedHost}`);
}

function protocolAllowsFill(saved: URL, page: URL): boolean {
  if (saved.protocol === "https:" && page.protocol === "http:") {
    return false;
  }
  return true;
}

export function hostnameMatches(savedUri: string, pageUrl: string): boolean {
  const saved = normalizeUrl(savedUri);
  const page = normalizeUrl(pageUrl);
  if (!saved || !page) return false;

  const savedHost = getHostname(saved);
  const pageHost = getHostname(page);

  if (isPublicSuffixOnly(savedHost)) return false;
  if (!hostsMatch(savedHost, pageHost)) return false;
  if (!protocolAllowsFill(saved, page)) return false;

  if (requiresPortMatch(saved, page)) {
    return effectivePort(saved) === effectivePort(page);
  }

  return true;
}

export function filterMatchingLogins(
  items: LoginItem[],
  pageUrl: string
): LoginItem[] {
  return items.filter((item) => hostnameMatches(item.uri, pageUrl));
}

export function originMatchesSaved(savedUri: string, origin: string): boolean {
  const saved = normalizeUrl(savedUri);
  if (!saved) return false;
  try {
    const pageOrigin = new URL(origin).origin;
    return hostnameMatches(savedUri, pageOrigin + "/");
  } catch {
    return false;
  }
}
