import { KeyRound, Lock, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Brand } from "./Brand";
import { Button } from "./Button";
import { ThemeToggle } from "./ThemeToggle";

type Props = {
  email: string;
  countLabel: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onLock: () => void;
  onLogout: () => void;
  children: React.ReactNode;
};

export function VaultShell({
  email,
  countLabel,
  collapsed,
  onToggleCollapse,
  onLock,
  onLogout,
  children,
}: Props) {
  return (
    <div className="shell" data-collapsed={collapsed ? "true" : "false"}>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Brand />
        </div>
        <nav aria-label="Primary">
          <button type="button" className="nav-item tip" aria-current="page" data-tip="Vault">
            <KeyRound size={18} aria-hidden="true" />
            <span className="nav-label">Vault</span>
          </button>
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
            <h1>Vault</h1>
            <p className="toolbar-email" title={email}>
              {email}
            </p>
          </div>
          <p className="count">{countLabel}</p>
        </header>
        <div className="shell-content">{children}</div>
      </div>
    </div>
  );
}
