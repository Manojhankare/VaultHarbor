import { Brand } from "./Brand";
import { Button } from "./Button";
import { SiteLink } from "./SiteLink";
import { ThemeToggle } from "./ThemeToggle";

type Props = {
  title: string;
  description?: string;
  meta?: string;
  onLogout?: () => void;
  children: React.ReactNode;
};

export function FocusedScreen({ title, description, meta, onLogout, children }: Props) {
  return (
    <div className="focused">
      <div className="focused-card">
        <div className="focused-toolbar">
          <div className="focused-brand">
            <Brand />
            <SiteLink />
          </div>
          <div className="row">
            <ThemeToggle />
            {onLogout ? (
              <Button variant="ghost" onClick={() => void onLogout()}>
                Log out
              </Button>
            ) : null}
          </div>
        </div>
        <h1>{title}</h1>
        {meta ? <p className="meta">{meta}</p> : null}
        {description ? <p className="lede">{description}</p> : null}
        {children}
      </div>
    </div>
  );
}
