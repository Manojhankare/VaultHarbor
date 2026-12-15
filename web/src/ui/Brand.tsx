type Props = {
  compact?: boolean;
};

export function Brand({ compact = false }: Props) {
  return (
    <div className={compact ? "brand brand-compact" : "brand"}>
      <img
        src="/vaultharborlogo_icon.png"
        alt="VaultHarbor"
        width={1230}
        height={1278}
      />
      {compact ? null : (
        <span className="brand-name" aria-hidden="true">
          VaultHarbor
        </span>
      )}
    </div>
  );
}
