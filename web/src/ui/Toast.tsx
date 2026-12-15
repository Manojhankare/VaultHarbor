type Props = {
  message: string | null;
  tone?: "success" | "danger";
};

export function Toast({ message, tone = "success" }: Props) {
  if (!message) return null;
  return (
    <div className={tone === "danger" ? "toast toast-danger" : "toast"} role="status">
      {message}
    </div>
  );
}
