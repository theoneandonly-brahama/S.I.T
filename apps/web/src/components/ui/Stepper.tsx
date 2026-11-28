interface StepperProps {
  steps: readonly string[];
  /** Zero-based index of the step currently visible. */
  current: number;
}

/**
 * Compact progress indicator. Steps already completed remain visible so the
 * student can see the shape of the journey without navigating backwards.
 */
export default function Stepper({ steps, current }: StepperProps) {
  return (
    <ol
      className="flex flex-col gap-3 sm:flex-row sm:items-start"
      aria-label="Submission progress"
    >
      {steps.map((step, index) => {
        const state =
          index < current
            ? 'complete'
            : index === current
              ? 'current'
              : 'upcoming';
        const marker = state === 'complete' ? '✓' : String(index + 1);

        return (
          <li
            key={step}
            aria-current={state === 'current' ? 'step' : undefined}
            className="flex flex-1 items-start gap-3 sm:flex-col sm:gap-2"
          >
            <span
              aria-hidden="true"
              className={[
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold',
                state === 'complete'
                  ? 'border-sea-500/40 bg-sea-500/15 text-sea-600 dark:text-sea-500'
                  : state === 'current'
                    ? 'border-brand-500 bg-brand-500 text-white'
                    : 'border-ink-200 bg-ink-50 text-ink-500 dark:border-white/10 dark:bg-white/5 dark:text-ink-400',
              ].join(' ')}
            >
              {marker}
            </span>
            <span
              className={[
                'pt-1 text-sm font-medium sm:pt-0',
                state === 'upcoming'
                  ? 'text-ink-400 dark:text-ink-500'
                  : 'text-ink-800 dark:text-ink-100',
              ].join(' ')}
            >
              <span className="sr-only">Step {index + 1}: </span>
              {step}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
