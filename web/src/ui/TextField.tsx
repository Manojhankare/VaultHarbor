import { useId } from "react";
import { Eye, EyeOff } from "lucide-react";

type Shared = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  spellCheck?: boolean;
  required?: boolean;
  error?: string;
  action?: React.ReactNode;
  placeholder?: string;
  name?: string;
  disabled?: boolean;
  id?: string;
};

type TextProps = Shared & {
  type?: "text" | "email" | "password" | "url";
  revealed?: boolean;
  onToggleReveal?: () => void;
};

export function TextField({
  label,
  value,
  onChange,
  type = "text",
  revealed = false,
  onToggleReveal,
  autoComplete,
  spellCheck,
  required,
  error,
  action,
  placeholder,
  name,
  disabled,
  id,
}: TextProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = useId();
  const inputType = onToggleReveal ? (revealed ? "text" : "password") : type;
  const revealLabel = revealed ? `Hide ${label}` : `Show ${label}`;

  return (
    <div className="field">
      <div className="field-label-row">
        <label htmlFor={fieldId}>{label}</label>
        {action}
      </div>
      <div className="field-control">
        <input
          id={fieldId}
          name={name}
          type={inputType}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          spellCheck={spellCheck}
          required={required}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        {onToggleReveal ? (
          <button
            type="button"
            className="btn btn-ghost btn-icon btn-sm field-reveal"
            onClick={onToggleReveal}
            onMouseDown={(event) => event.preventDefault()}
            aria-pressed={revealed}
            aria-label={revealLabel}
            title={revealLabel}
          >
            {revealed ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="field-error" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

type AreaProps = Shared & {
  rows?: number;
};

export function TextArea({
  label,
  value,
  onChange,
  autoComplete,
  spellCheck,
  required,
  error,
  placeholder,
  name,
  disabled,
  id,
  rows = 4,
}: AreaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = useId();

  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <textarea
        id={fieldId}
        name={name}
        value={value}
        rows={rows}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        spellCheck={spellCheck}
        required={required}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error ? (
        <p className="field-error" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
