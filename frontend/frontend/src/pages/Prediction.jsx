import { useState } from 'react'
import { AlertTriangle, ArrowRight, Check, Droplets, LoaderCircle, ShieldCheck } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import useApiResource from '../hooks/useApiResource.js'
import { getApiErrorMessage, getModels, postPrediction } from '../services/api.js'

const features = [
  { name: 'ph', label: 'pH', description: 'Acidity / alkalinity level' },
  { name: 'Hardness', label: 'Hardness', description: 'Water hardness' },
  { name: 'Solids', label: 'Solids', description: 'Total dissolved solids' },
  { name: 'Chloramines', label: 'Chloramines', description: 'Chloramine concentration' },
  { name: 'Sulfate', label: 'Sulfate', description: 'Sulfate concentration' },
  { name: 'Conductivity', label: 'Conductivity', description: 'Electrical conductivity' },
  { name: 'Organic_carbon', label: 'Organic carbon', description: 'Organic carbon concentration' },
  { name: 'Trihalomethanes', label: 'Trihalomethanes', description: 'Trihalomethane concentration' },
  { name: 'Turbidity', label: 'Turbidity', description: 'Water turbidity' },
]

const emptyValues = Object.fromEntries(features.map(({ name }) => [name, '']))

function Prediction() {
  const [values, setValues] = useState(emptyValues)
  const [result, setResult] = useState(null)
  const [requestError, setRequestError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const modelInfo = useApiResource(getModels)

  function updateValue(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
    setResult(null)
    setRequestError('')
  }

  async function submitPrediction(event) {
    event.preventDefault()
    setResult(null)
    setRequestError('')

    const payload = {}
    for (const { name } of features) {
      const rawValue = values[name]
      if (rawValue.trim() === '') {
        setRequestError(`Enter a value for ${name}.`)
        return
      }

      const numericValue = Number(rawValue)
      if (!Number.isFinite(numericValue)) {
        setRequestError(`${name} must be a finite number.`)
        return
      }
      payload[name] = numericValue
    }

    setSubmitting(true)
    try {
      const prediction = await postPrediction(payload)
      setResult(prediction)
    } catch (error) {
      setRequestError(getApiErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  const hasProbability =
    typeof result?.probability === 'number' && Number.isFinite(result.probability)

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="SCREENING / NEW SAMPLE"
        title="Water potability prediction"
        description="Enter a water sample's measured parameters to request a prediction from the configured model."
      />

      <div className="prediction-layout">
        <section className="panel prediction-form-panel">
          <div className="panel-heading form-panel-heading">
            <div className="form-heading-icon"><Droplets size={18} /></div>
            <div>
              <h2>Water sample input</h2>
              <p>Provide all nine numeric measurements. No safety limits are assumed.</p>
            </div>
          </div>

          <form onSubmit={submitPrediction} noValidate>
            <div className="field-grid">
              {features.map(({ name, label, description }) => (
                <label className="field" htmlFor={`feature-${name}`} key={name}>
                  <span className="field-label">{label}<span aria-hidden="true"> *</span></span>
                  <span className="field-description">{description}</span>
                  <input
                    id={`feature-${name}`}
                    name={name}
                    type="number"
                    step="any"
                    inputMode="decimal"
                    placeholder="Enter a value"
                    value={values[name]}
                    required
                    onChange={(event) => updateValue(name, event.target.value)}
                    aria-label={label}
                  />
                </label>
              ))}
            </div>

            {requestError && (
              <div className="inline-error" role="alert">
                <AlertTriangle size={17} /> <span>{requestError}</span>
              </div>
            )}

            <div className="form-actions">
              <p><span className="required-mark">*</span> Required fields · numeric values only</p>
              <button className="button button-primary submit-button" type="submit" disabled={submitting}>
                {submitting ? <><LoaderCircle className="spin" size={17} /> Analyzing sample</> : <>Run prediction <ArrowRight size={17} /></>}
              </button>
            </div>
          </form>

          <div className="model-source-note">
            <span className={`status-dot ${modelInfo.data ? 'status-online' : modelInfo.loading ? 'status-loading' : 'status-offline'}`} />
            <span>
              {modelInfo.data
                ? `Active model: ${modelInfo.data.selected_model}`
                : modelInfo.loading
                  ? 'Checking model availability…'
                  : 'Model unavailable — prediction will be reported as an API error'}
            </span>
          </div>
        </section>

        <aside className="result-column">
          <section className={`result-panel ${result ? (result.predicted_class === 1 ? 'result-potable' : 'result-nonpotable') : ''}`}>
            <div className="result-topline">
              <span className="result-icon">{result ? <Check size={18} /> : <ActivityIcon />}</span>
              <span>{result ? 'PREDICTION COMPLETE' : 'PREDICTION RESULT'}</span>
            </div>

            {result ? (
              <div className="result-content" aria-live="polite">
                <span className="result-class-number">CLASS {result.predicted_class}</span>
                <h2>{result.potability}</h2>
                <p className="result-message">{result.message}</p>
                <div className="result-details">
                  <div><span>Model</span><strong>{result.model_name}</strong></div>
                  {hasProbability && (
                    <div><span>Potable-class probability</span><strong>{(result.probability * 100).toFixed(1)}%</strong></div>
                  )}
                </div>
                <p className="result-disclaimer">{result.disclaimer}</p>
              </div>
            ) : (
              <div className="result-empty" aria-live="polite">
                <div className="result-orbit"><Droplets size={27} /></div>
                <h2>Ready when you are</h2>
                <p>Complete the sample form and submit it to see the model's actual response.</p>
                <div className="result-empty-foot"><ShieldCheck size={15} /> No prediction is shown until the API responds.</div>
              </div>
            )}
          </section>

          <div className="notice-card">
            <ShieldCheck size={19} />
            <p>
              This result is an educational screening only. It cannot certify water as
              safe to drink; laboratory testing and applicable standards are necessary.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}

function ActivityIcon() {
  return <Droplets size={19} />
}

export default Prediction
