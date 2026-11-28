import type { TextareaHTMLAttributes } from 'react';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
}

/** Labelled multi-line input with accessible validation messages. */
export default function Textarea({
  label,
  hint,
  error,
  id,
  name,
  className = '',
  rows = 4,
  ...props
}: TextareaProps) {
  const inputId = id ?? name;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div>
      <label className="form-label" htmlFor={inputId}>
        {label}
      </label>
      <textarea
        id={inputId}
        name={name}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`form-input resize-y ${className}`}
        {...props}
      />
      {hint && !error ? (
        <p id={hintId} className="mt-1 text-xs text-ink-500 dark:text-ink-400">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          className="mt-1 text-xs text-brand-600 dark:text-brand-300"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
