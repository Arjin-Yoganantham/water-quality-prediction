import { AlertCircle, RefreshCw } from 'lucide-react'

function ResourceState({ loading, error, onRetry, children, empty = false, emptyMessage }) {
  if (loading) {
    return (
      <div className="resource-state" role="status">
        <span className="loading-spinner" />
        <span>Loading live data…</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="resource-error" role="alert">
        <AlertCircle size={18} />
        <div>
          <strong>Data unavailable</strong>
          <p>{error}</p>
        </div>
        {onRetry && (
          <button className="text-button" type="button" onClick={onRetry}>
            <RefreshCw size={14} /> Retry
          </button>
        )}
      </div>
    )
  }

  if (empty) {
    return <div className="resource-empty">{emptyMessage || 'No data is available yet.'}</div>
  }

  return children
}

export default ResourceState
