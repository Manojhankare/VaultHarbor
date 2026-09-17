import type { AutofillPrompt } from "../shared/matching-credentials";
import {
  normalizeUrl,
  isIpOrLocalhost,
  isNonDefaultPort,
  formatHostPort,
  getHostname,
  bareHostname,
} from "../domain/url";

export type PickerItem = {
  id: string;
  name: string;
  username: string;
  uri: string;
};

export function pickerPromptFromSearch(search: string): AutofillPrompt {
  const query = search.startsWith("?") ? search.slice(1) : search;
  const params = new URLSearchParams(query);
  const prompt = params.get("prompt");
  if (prompt === "locked" || prompt === "signed_out" || prompt === "needs_setup") {
    return prompt;
  }
  if (params.get("locked") === "1") return "locked";
  return "none";
}

export function pickerPromptCopy(prompt: AutofillPrompt): {
  title: string;
  copy: string;
  button: string;
  frameTitle: string;
} | null {
  if (prompt === "locked") {
    return {
      title: "VaultHarbor is locked",
      copy: "Unlock to autofill this site.",
      button: "Unlock",
      frameTitle: "VaultHarbor is locked",
    };
  }
  if (prompt === "signed_out") {
    return {
      title: "You're not signed in",
      copy: "Sign in to autofill this site.",
      button: "Sign in",
      frameTitle: "Sign in to VaultHarbor",
    };
  }
  if (prompt === "needs_setup") {
    return {
      title: "Finish vault setup",
      copy: "Create a master password to autofill.",
      button: "Set up vault",
      frameTitle: "Set up VaultHarbor",
    };
  }
  return null;
}

/** Username is what you pick between accounts; name/site is secondary. */
export function pickerPrimaryLabel(item: Pick<PickerItem, "name" | "username">): string {
  return item.username.trim() || item.name.trim() || "Login";
}

function stripWww(host: string): string {
  return host.replace(/^www\./i, "").toLowerCase();
}

/** Saved titles like instagram.com / www.instagram.com — not a custom label. */
export function isHostnameLikeName(name: string): boolean {
  const n = name.trim().toLowerCase();
  if (!n) return false;
  return /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(n);
}

/** Default IP / localhost / host:port titles are not custom vault labels. */
export function isDefaultSiteName(name: string, uri: string): boolean {
  const n = name.trim().toLowerCase();
  if (!n) return false;
  const url = normalizeUrl(uri);
  if (!url) return false;
  const host = getHostname(url);
  const hostPort = formatHostPort(url).toLowerCase();
  if (n === host || n === stripWww(host) || n === hostPort) return true;
  if (bareHostname(n) === host) return true;
  if (isIpOrLocalhost(host) && (n === host || n.startsWith(`${host}:`) || n.startsWith(`[${host}]:`))) {
    return true;
  }
  return false;
}

function needsPortDistinction(uri: string): boolean {
  const url = normalizeUrl(uri);
  if (!url) return false;
  return isIpOrLocalhost(getHostname(url)) || isNonDefaultPort(url);
}

/** Custom vault name, or host:port when IP/localhost/non-default-port needs distinction. */
export function pickerSecondaryLabel(
  item: Pick<PickerItem, "name" | "username" | "uri">
): string | null {
  const primary = pickerPrimaryLabel(item);
  const name = item.name.trim();
  const url = normalizeUrl(item.uri);
  const portLabel = url && needsPortDistinction(item.uri) ? formatHostPort(url) : null;

  const hasCustomName =
    Boolean(name) &&
    name !== primary &&
    !isHostnameLikeName(name) &&
    !isDefaultSiteName(name, item.uri) &&
    !(url && stripWww(getHostname(url)) === stripWww(name));

  if (hasCustomName) return name;
  return portLabel;
}
