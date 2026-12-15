type Props = {
  variant?: "lines" | "list";
};

export function Skeleton({ variant = "lines" }: Props) {
  if (variant === "list") {
    return (
      <div className="skeleton-list" aria-hidden="true">
        <div className="skeleton-row" />
        <div className="skeleton-row" />
        <div className="skeleton-row" />
      </div>
    );
  }
  return (
    <div className="skeleton-stack" aria-hidden="true">
      <div className="skeleton" />
      <div className="skeleton skeleton-short" />
      <div className="skeleton skeleton-shorter" />
    </div>
  );
}
