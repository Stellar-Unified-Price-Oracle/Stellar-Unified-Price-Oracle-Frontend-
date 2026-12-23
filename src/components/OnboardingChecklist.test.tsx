import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OnboardingChecklist } from './OnboardingChecklist'
import type { OnboardingChecklistState } from '../utils/onboardingChecklist'

afterEach(() => cleanup())

const fresh: OnboardingChecklistState = {
  pinPair: false,
  createAlert: false,
  tryExport: false,
  openApiDocs: false,
  dismissed: false,
}

describe('OnboardingChecklist', () => {
  it('renders every step for a first visit', () => {
    render(<OnboardingChecklist progress={fresh} onDismiss={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Getting started' })).toBeInTheDocument()
    expect(screen.getByText('Pin a pair')).toBeInTheDocument()
    expect(screen.getByText('Create an alert')).toBeInTheDocument()
    expect(screen.getByText('Try an export')).toBeInTheDocument()
    expect(screen.getByText('Open the API docs')).toBeInTheDocument()
  })

  it('ticks completed steps off from real actions', () => {
    render(<OnboardingChecklist progress={{ ...fresh, pinPair: true }} onDismiss={vi.fn()} />)
    expect(screen.getByText('Pin a pair')).toHaveClass('line-through')
    expect(screen.getByText('Create an alert')).not.toHaveClass('line-through')
  })

  it('hides when dismissed', () => {
    const { container } = render(
      <OnboardingChecklist progress={{ ...fresh, dismissed: true }} onDismiss={vi.fn()} />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('hides once every step is complete', () => {
    const { container } = render(
      <OnboardingChecklist
        progress={{ ...fresh, pinPair: true, createAlert: true, tryExport: true, openApiDocs: true }}
        onDismiss={vi.fn()}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('invokes the dismiss handler', () => {
    const onDismiss = vi.fn()
    render(<OnboardingChecklist progress={fresh} onDismiss={onDismiss} />)
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss getting-started checklist' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
