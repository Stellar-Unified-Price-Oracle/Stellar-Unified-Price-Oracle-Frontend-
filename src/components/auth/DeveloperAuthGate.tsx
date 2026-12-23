import { type ReactElement, type ReactNode } from 'react'
import { useAuth } from '../../auth/AuthContext'

/**
 * Generic scope-based authorization gate for use in components that accept a
 * `requiredScope` prop directly rather than a route key. Use the route-based
 * gate in `src/auth/DeveloperAuthGate.tsx` for page-level route gating.
 */
export function DeveloperAuthGate({
  children,
  requiredScope,
}: {
  children: ReactNode
  requiredScope: string
}): ReactElement {
  // The mock in tests returns { scopes, isAuthenticated, ... } directly.
  // In production useAuth() returns AuthContextValue which now includes scopes.
  const auth = useAuth() as ReturnType<typeof useAuth> & {
    isAuthenticated?: boolean
    isLoading?: boolean
  }

  const granted: string[] = Array.isArray(auth.scopes) ? auth.scopes : []
  const isAuthenticated = auth.isAuthenticated ?? auth.status === 'authenticated'

  if (!isAuthenticated || !granted.includes(requiredScope)) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <p className="text-sm text-gray-400 max-w-xs">
          You do not have permission to access this feature. This action requires the{' '}
          <code className="text-gray-300">{requiredScope}</code> scope.
        </p>
      </div>
    )
  }

  return <>{children}</>
}
