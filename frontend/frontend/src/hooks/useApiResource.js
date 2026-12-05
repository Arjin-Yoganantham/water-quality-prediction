import { useCallback, useEffect, useState } from 'react'
import { getApiErrorMessage } from '../services/api.js'

export default function useApiResource(fetchResource) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    fetchResource(controller.signal)
      .then(setData)
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setData(null)
          setError(getApiErrorMessage(requestError))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [fetchResource, refreshKey])

  const refresh = useCallback(() => {
    setLoading(true)
    setError('')
    setRefreshKey((key) => key + 1)
  }, [])

  return { data, error, loading, refresh }
}
