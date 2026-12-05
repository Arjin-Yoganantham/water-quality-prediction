import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Database,
  FlaskConical,
  Info,
  Layers3,
  Waves,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ChartCard, { PlotChart } from '../components/ChartCard.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ResourceState from '../components/ResourceState.jsx'
import StatCard from '../components/StatCard.jsx'
import useApiResource from '../hooks/useApiResource.js'
import { getAnalytics, getModelComparison } from '../services/api.js'

const numberFormat = new Intl.NumberFormat('en-US')

function Dashboard() {
  const analytics = useApiResource(getAnalytics)
  const comparisons = useApiResource(getModelComparison)
  const missingTotal = analytics.data
    ? Object.values(analytics.data.missing_values).reduce((total, count) => total + count, 0)
    : null
  const modelCount = comparisons.data?.length ?? null
  const distribution = analytics.data
    ? [
        {
          type: 'pie',
          hole: 0.74,
          labels: ['Potable', 'Non-potable'],
          values: [analytics.data.potable_count, analytics.data.non_potable_count],
          marker: { colors: ['#189878', '#ef8064'], line: { color: '#ffffff', width: 4 } },
          textinfo: 'none',
          hovertemplate: '%{label}<br>%{value:,} records<extra></extra>',
        },
      ]
    : []
  const comparisonRows = comparisons.data || []
  const performanceTraces = [
    { key: 'accuracy', label: 'Accuracy', color: '#178f8b' },
    { key: 'precision', label: 'Precision', color: '#519ed1' },
    { key: 'recall', label: 'Recall', color: '#7aa88c' },
    { key: 'f1_score', label: 'F1-score', color: '#e5a56c' },
  ]
    .map(({ key, label, color }) => ({
      type: 'bar',
      name: label,
      x: comparisonRows.map((row) => row[key]),
      y: comparisonRows.map((row) => row.model_name),
      orientation: 'h',
      marker: { color },
      hovertemplate: `${label}: %{x:.3f}<extra>%{y}</extra>`,
    }))
    .filter((trace) => trace.x.some((value) => Number.isFinite(value)))

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="WATER QUALITY / OVERVIEW"
        title="Water quality overview"
        description="A clear view of your dataset, class balance, and model evaluation data."
        action={
          <Link className="button button-primary" to="/prediction">
            <FlaskConical size={16} /> New prediction
          </Link>
        }
      />

      <section className="stat-grid" aria-label="Dataset summary">
        <StatCard
          label="Dataset records"
          value={analytics.loading ? '—' : analytics.data ? numberFormat.format(analytics.data.total_records) : 'Unavailable'}
          note={analytics.error ? 'Source dataset unavailable' : 'Rows in the source dataset'}
          icon={Database}
          tone="blue"
        />
        <StatCard
          label="Input features"
          value={analytics.loading ? '—' : analytics.data?.total_features ?? 'Unavailable'}
          note="Model input parameters"
          icon={Layers3}
          tone="aqua"
        />
        <StatCard
          label="Missing measurements"
          value={analytics.loading ? '—' : missingTotal === null ? 'Unavailable' : numberFormat.format(missingTotal)}
          note="Across all input features"
          icon={Activity}
          tone="amber"
        />
        <StatCard
          label="Models evaluated"
          value={comparisons.loading ? '—' : modelCount === null ? 'Unavailable' : modelCount}
          note={comparisons.error ? 'Evaluation file unavailable' : 'From saved comparison results'}
          icon={BarChart3}
          tone="green"
        />
      </section>

      <section className="dashboard-grid">
        <ChartCard title="Potability distribution" description="Class counts from the source dataset">
          <ResourceState
            loading={analytics.loading}
            error={analytics.error}
            onRetry={analytics.refresh}
          >
            {analytics.data && (
              <>
                <div className="donut-wrap">
                  <PlotChart
                    data={distribution}
                    layout={{
                      margin: { t: 4, r: 4, b: 4, l: 4 },
                      showlegend: true,
                      legend: { orientation: 'h', x: 0.5, xanchor: 'center', y: -0.02 },
                      annotations: [
                        {
                          text: numberFormat.format(analytics.data.total_records),
                          showarrow: false,
                          font: { size: 23, color: '#203d51', family: 'Inter, sans-serif' },
                        },
                      ],
                    }}
                  />
                </div>
                <div className="chart-footnote">
                  <span><i className="legend-dot legend-potable" /> Potable <strong>{numberFormat.format(analytics.data.potable_count)}</strong></span>
                  <span><i className="legend-dot legend-nonpotable" /> Non-potable <strong>{numberFormat.format(analytics.data.non_potable_count)}</strong></span>
                </div>
              </>
            )}
          </ResourceState>
        </ChartCard>

        <ChartCard title="Missing values by feature" description="Observed blank measurements in the source dataset">
          <ResourceState
            loading={analytics.loading}
            error={analytics.error}
            onRetry={analytics.refresh}
          >
            {analytics.data && (
              <PlotChart
                className="plot-tall"
                data={[
                  {
                    type: 'bar',
                    x: Object.keys(analytics.data.missing_values),
                    y: Object.values(analytics.data.missing_values),
                    marker: { color: '#43a5a0', borderRadius: 5 },
                    hovertemplate: '%{x}<br>%{y:,} missing<extra></extra>',
                  },
                ]}
                layout={{
                  margin: { t: 14, r: 8, b: 68, l: 42 },
                  yaxis: { title: { text: 'Missing records', standoff: 8 }, rangemode: 'tozero' },
                  xaxis: { tickangle: -30 },
                }}
              />
            )}
          </ResourceState>
        </ChartCard>

        <ChartCard
          title="Model performance"
          description="Evaluation metrics from the saved model comparison"
          className="dashboard-wide"
        >
          <ResourceState
            loading={comparisons.loading}
            error={comparisons.error}
            onRetry={comparisons.refresh}
            empty={comparisons.data?.length === 0}
            emptyMessage="The saved comparison file contains no model results."
          >
            {comparisons.data && comparisons.data.length > 0 && (
              <PlotChart
                className="plot-medium"
                data={performanceTraces}
                layout={{
                  barmode: 'group',
                  margin: { t: 10, r: 14, b: 36, l: 130 },
                  xaxis: { title: { text: 'Reported score' }, rangemode: 'tozero' },
                  legend: { orientation: 'h', x: 0, y: 1.16 },
                }}
              />
            )}
          </ResourceState>
        </ChartCard>

        <section className="panel data-limitation">
          <div className="limitation-icon"><Info size={18} /></div>
          <div>
            <h2>More data for deeper analysis</h2>
            <p>
              The current analytics endpoint provides aggregate feature statistics, not
              row-level measurements or correlations. Histograms and a correlation
              heatmap are omitted until the backend exposes those values.
            </p>
            <Link to="/analytics" className="inline-link">Explore available statistics <ArrowUpRight size={15} /></Link>
          </div>
          <Waves className="limitation-decoration" size={76} strokeWidth={1} />
        </section>
      </section>

      <section className="quick-links">
        <Link to="/analytics" className="quick-link-card">
          <span className="quick-link-icon quick-aqua"><Activity size={19} /></span>
          <span><strong>Explore dataset analytics</strong><small>Review feature statistics and missing values</small></span>
          <ArrowUpRight size={16} />
        </Link>
        <Link to="/models" className="quick-link-card">
          <span className="quick-link-icon quick-blue"><BarChart3 size={19} /></span>
          <span><strong>Compare trained models</strong><small>Inspect saved evaluation metrics</small></span>
          <ArrowUpRight size={16} />
        </Link>
      </section>
    </div>
  )
}

export default Dashboard
