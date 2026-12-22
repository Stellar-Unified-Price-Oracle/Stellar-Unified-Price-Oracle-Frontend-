import { useId, type ReactElement } from 'react'
import {
  getOnboardingSteps,
  isOnboardingComplete,
  type OnboardingChecklistState,
} from '../utils/onboardingChecklist'

interface OnboardingChecklistProps {
  progress: OnboardingChecklistState
  onDismiss: () => void
}

/**
 * Getting-started checklist for first-time visitors (#1022 / #1150).
 * Completion is conveyed in text as well as colour, and the dismiss control
 * is a native button, so keyboard and screen-reader users get the same
 * information. Renders nothing once dismissed or fully complete.
 */
export function OnboardingChecklist({ progress, onDismiss }: OnboardingChecklistProps): ReactElement | null {
  const headingId = useId()

  if (progress.dismissed || isOnboardingComplete(progress)) return null

  const steps = getOnboardingSteps(progress)
  const doneCount = steps.filter((step) => step.done).length

  return (
    <section aria-labelledby={headingId} className="mb-6 rounded-xl border border-gray-800 bg-gray-900/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id={headingId} className="text-base font-semibold text-gray-100">
            Getting started
          </h2>
          <p className="text-xs text-gray-400">
            {doneCount} of {steps.length} steps complete — the checklist hides itself once you finish.
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded border border-gray-700 px-3 py-1 text-xs text-gray-300 hover:bg-gray-800"
          aria-label="Dismiss getting-started checklist"
        >
          Dismiss
        </button>
      </div>
      <ol className="mt-3 flex flex-col gap-2">
        {steps.map((step, index) => (
          <li key={step.id} className="flex gap-3 text-sm">
            <span aria-hidden="true" className={step.done ? 'text-emerald-400' : 'text-gray-500'}>
              {step.done ? '✓' : index + 1}
            </span>
            <div>
              <p className={step.done ? 'text-gray-400 line-through' : 'text-gray-100'}>
                {step.title}
                <span className="sr-only">{step.done ? ' (completed)' : ' (to do)'}</span>
              </p>
              <p className="text-xs text-gray-400">{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
