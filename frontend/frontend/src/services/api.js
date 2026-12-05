import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export function getHealth(signal) {
  return api.get('/health', { signal }).then(({ data }) => data)
}

export function postPrediction(payload, signal) {
  return api.post('/predict', payload, { signal }).then(({ data }) => data)
}

export function getAnalytics(signal) {
  return api.get('/analytics', { signal }).then(({ data }) => data)
}

export function getModels(signal) {
  return api.get('/models', { signal }).then(({ data }) => data)
}

export function getModelComparison(signal) {
  return api.get('/model-comparison', { signal }).then(({ data }) => data)
}

export function getApiErrorMessage(error) {
  const detail = error?.response?.data?.detail
  if (typeof detail === 'string') {
    if (/model_comparison\.csv|model comparison results are unavailable/i.test(detail)) {
      return 'Saved model comparison metrics are unavailable. Generate the Phase 2 comparison file to enable this view.'
    }
    if (/best_model\.joblib|trained model artifact/i.test(detail)) {
      return 'The trained model is unavailable. Generate the Phase 2 model artifacts before requesting predictions.'
    }
    if (/water_potability\.csv/i.test(detail)) {
      return 'The source dataset is unavailable. Restore the Phase 2 dataset file to view analytics.'
    }
    return detail
  }
  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg).filter(Boolean).join(' ')
  }
  if (error?.code === 'ECONNABORTED') {
    return 'The backend did not respond in time. Please try again.'
  }
  if (error?.response) {
    return `The backend returned an unexpected response (${error.response.status}).`
  }
  return 'Unable to reach the backend. Check that the FastAPI server is running.'
}
