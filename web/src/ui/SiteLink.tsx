import { ExternalLink } from "lucide-react";

const SITE_URL = "https://vaultharbor.manojhankare.in";

export function SiteLink() {
  return (
    <a
      className="site-link"
      href={SITE_URL}
      target="_blank"
      rel="noreferrer"
      aria-label="VaultHarbor website"
      title="Website"
    >
      <ExternalLink size={14} aria-hidden="true" />
      <span className="site-link-label">Website</span>
    </a>
  );
}
