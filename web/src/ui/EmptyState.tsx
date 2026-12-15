type Props = {
  icon?: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
};

export function EmptyState({ icon, title, body, action }: Props) {
  return (
    <div className="empty">
      {icon ? (
        <div className="empty-icon" aria-hidden="true">
          {icon}
        </div>
      ) : null}
      <h2>{title}</h2>
      <p>{body}</p>
      {action}
    </div>
  );
}
