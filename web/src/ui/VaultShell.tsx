import { KeyRound, Lock, LogOut, PanelLeftClose, PanelLeftOpen, Plus, Shield, Trash2 } from "lucide-react";
import { Brand } from "./Brand";
import { Button } from "./Button";
import { SiteLink } from "./SiteLink";
import { ThemeToggle } from "./ThemeToggle";

export type VaultSection = "vault" | "trash" | "security";

const NAV: { id: VaultSection; label: string; icon: typeof KeyRound }[] = [
  { id: "vault", label: "Vault", icon: KeyRound },
  { id: "trash", label: "Trash", icon: Trash2 },
  { id: "security", label: "Security", icon: Shield },
];

type Props = {
  email: string;
  title: string;
  section: VaultSection;
  countLabel: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSection: (section: VaultSection) => void;
  onLock: () => void;
  onLogout: () => void;
  onAddLogin: () => void;
  children: React.ReactNode;
};

export function VaultShell({
  email,
  title,
  section,
  countLabel,
  collapsed,
  onToggleCollapse,
  onSection,
  onLock,
  onLogout,
  onAddLogin,
  children,
}: Props) {
  return (
    <div className="shell" data-collapsed={collapsed ? "true" : "false"}>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Brand />
          <SiteLink />
        </div>
        <nav aria-label="Primary">
          {NAV.map((item) => {
            const Icon = item.icon;
            const current = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="nav-item tip"
                aria-current={current ? "page" : undefined}
                data-tip={item.label}
                onClick={() => onSection(item.id)}
              >
                <Icon size={18} aria-hidden="true" />
                <span className="nav-label">{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <p className="sidebar-email" title={email}>
            {email}
          </p>
          <ThemeToggle />
          <Button variant="ghost" className="nav-action tip" onClick={onLock} aria-label="Lock" data-tip="Lock">
            <Lock size={18} aria-hidden="true" />
            <span className="nav-label">Lock</span>
          </Button>
          <Button
            variant="ghost"
            className="nav-action tip"
            onClick={() => void onLogout()}
            aria-label="Log out"
            data-tip="Log out"
          >
            <LogOut size={18} aria-hidden="true" />
            <span className="nav-label">Log out</span>
          </Button>
          <Button
            variant="icon"
            className="collapse-toggle tip"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            data-tip={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={18} aria-hidden="true" />
            )}
          </Button>
        </div>
      </aside>
      <div className="shell-main">
        <header className="toolbar">
          <div className="toolbar-copy">
            <h1>{title}</h1>
            <p className="toolbar-email" title={email}>
              {email}
            </p>
          </div>
          <div className="toolbar-actions">
            {section === "vault" ? (
              <Button
                variant="outline"
                size="sm"
                className="add-login"
                onClick={onAddLogin}
                aria-label="Add login"
                title="Add login"
              >
                <Plus size={16} aria-hidden="true" />
              </Button>
            ) : null}
            {countLabel ? <p className="count">{countLabel}</p> : null}
          </div>
        </header>
        <div className="shell-content">{children}</div>
      </div>
    </div>
  );
}
