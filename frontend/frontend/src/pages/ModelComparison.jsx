import { Award, BarChart3, Info, Trophy } from 'lucide-react'
import ChartCard, { PlotChart } from '../components/ChartCard.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ResourceState from '../components/ResourceState.jsx'
import StatCard from '../components/StatCard.jsx'
import useApiResource from '../hooks/useApiResource.js'
import { getModelComparison } from '../services/api.js'

const metricDefinitions = [
  { key: 'accuracy', label: 'Accuracy', color: '#178f8b' },
  { key: 'precision', label: 'Precision', color: '#519ed1' },
  { key: 'recall', label: 'Recall', color: '#7aa88c' },
  { key: 'f1_score', label: 'F1-score', color: '#e5a56c' },
  { key: 'roc_auc', label: 'ROC-AUC', color: '#917cc3' },
]

const metricFormat = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 4,
})

function ModelComparison() {
  const comparison = useApiResource(getModelComparison)
  const rows = comparison.data || []
  const f1Values = rows.map((row) => row.f1_score).filter(Number.isFinite)
  const bestF1 = f1Values.length ? Math.max(...f1Values) : null
  const bestModels = bestF1 === null
    ? []
    : rows.filter((row) => row.f1_score === bestF1).map((row) => row.model_name)
  const metricTraces = metricDefinitions
    .filter(({ key }) => rows.some((row) => Number.isFinite(row[key])))
    .map(({ key, label, color }) => ({
      type: 'bar',
      name: label,
      x: rows.map((row) => row[key]),
      y: rows.map((row) => row.model_name),
      orientation: 'h',
      marker: { color },
      hovertemplate: `${label}: %{x}<extra>%{y}</extra>`,
    }))

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="MODELS / EVALUATION"
        title="Model comparison"
        description="Scores show mean 5-fold stratified cross-validation on the training split. Holdout metrics are reported separately and are not used to select the model."
        action={
          <span className="live-data-tag">
            <span className={`status-dot ${comparison.data ? 'status-online' : comparison.loading ? 'status-loading' : 'status-offline'}`} />
            {comparison.data ? 'SAVED METRICS' : comparison.loading ? 'LOADING METRICS' : 'METRICS UNAVAILABLE'}
          </span>
        }
      />

      {comparison.error && (
        <ResourceState loading={comparison.loading} error={comparison.error} onRetry={comparison.refresh} />
      )}
      {!comparison.error && comparison.loading && <ResourceState loading />}
      {comparison.data && (
        <>
          <section className="stat-grid model-stat-grid">
            <StatCard
              label="Models in report"
              value={rows.length}
              note="Rows in the saved comparison file"
              icon={BarChart3}
              tone="blue"
            />
            <StatCard
              label="Highest reported F1"
              value={bestF1 === null ? '—' : metricFormat.format(bestF1)}
              note="Based on available evaluation results"
              icon={Trophy}
              tone="amber"
            />
            <StatCard
              label="Leading model"
              value={bestModels.length === 0 ? '—' : bestModels.length === 1 ? bestModels[0] : `${bestModels.length} tied`}
              note={bestModels.length ? 'Highest F1-score in this report' : 'F1-score not reported'}
              icon={Award}
              tone="green"
            />
          </section>

          {rows.length === 0 ? (
            <div className="panel">
              <ResourceState empty emptyMessage="The saved comparison file contains no evaluation results." />
            </div>
          ) : (
            <>
              {metricTraces.length > 0 ? (
                <ChartCard
                  title="Reported evaluation metrics"
                  description="Mean cross-validation scores for Logistic Regression, Decision Tree, and Random Forest"
                >
                  <PlotChart
                    className="plot-medium"
                    data={metricTraces}
                    layout={{
                      barmode: 'group',
                      margin: { t: 12, r: 15, b: 36, l: 145 },
                      xaxis: { title: { text: 'Reported score' }, rangemode: 'tozero' },
                      legend: { orientation: 'h', x: 0, y: 1.15 },
                    }}
                  />
                </ChartCard>
              ) : (
                <div className="analysis-limits">
                  <Info size={18} />
                  <div>
                    <strong>No numeric metrics were provided.</strong>
                    <p>The comparison report has model rows but no plottable metric values.</p>
                  </div>
                </div>
              )}

              <section className="panel">
                <div className="panel-heading table-panel-heading">
                  <div>
                    <h2>Evaluation results</h2>
                    <p>Mean cross-validation scores; unreported values are shown as a dash.</p>
                  </div>
                  <span className="table-count">{rows.length} MODELS</span>
                </div>
                <div className="table-scroll">
                  <table className="data-table comparison-table">
                    <thead>
                      <tr>
                        <th scope="col">Model</th>
                        <th scope="col">Accuracy</th>
                        <th scope="col">Precision</th>
                        <th scope="col">Recall</th>
                        <th scope="col">F1-score</th>
                        <th scope="col">ROC-AUC</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => {
                        const isBest = bestF1 !== null && row.f1_score === bestF1
                        return (
                          <tr className={isBest ? 'best-model-row' : ''} key={row.model_name}>
                            <th scope="row">
                              <span className="model-name-cell">
                                {row.model_name}
                                {isBest && <span className="best-pill">TOP F1</span>}
                              </span>
                            </th>
                            {metricDefinitions.map(({ key }) => (
                              <td key={key}>
                                {Number.isFinite(row[key]) ? metricFormat.format(row[key]) : '—'}
                              </td>
                            ))}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}

export default ModelComparison
