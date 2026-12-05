import { Activity, Database, Droplets, Info, SlidersHorizontal } from 'lucide-react'
import ChartCard, { PlotChart } from '../components/ChartCard.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ResourceState from '../components/ResourceState.jsx'
import StatCard from '../components/StatCard.jsx'
import useApiResource from '../hooks/useApiResource.js'
import { getAnalytics } from '../services/api.js'

const numberFormat = new Intl.NumberFormat('en-US')
const decimalFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

function formatValue(value) {
  return Number.isFinite(value) ? decimalFormat.format(value) : '—'
}

function DatasetAnalytics() {
  const analytics = useApiResource(getAnalytics)
  const data = analytics.data
  const featureNames = data ? Object.keys(data.feature_statistics) : []
  const missingTotal = data
    ? Object.values(data.missing_values).reduce((total, count) => total + count, 0)
    : null

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="DATA / EXPLORATION"
        title="Dataset analytics"
        description="Explore the source dataset's class balance, data completeness, and feature summaries."
        action={
          <span className="live-data-tag">
            <span className={`status-dot ${data ? 'status-online' : analytics.loading ? 'status-loading' : 'status-offline'}`} />
            {data ? 'SOURCE DATA' : analytics.loading ? 'LOADING DATA' : 'DATA UNAVAILABLE'}
          </span>
        }
      />

      {analytics.error && (
        <ResourceState loading={analytics.loading} error={analytics.error} onRetry={analytics.refresh} />
      )}
      {!analytics.error && analytics.loading && <ResourceState loading />}
      {data && (
        <>
          <section className="stat-grid">
            <StatCard
              label="Total records"
              value={numberFormat.format(data.total_records)}
              note="Rows in the source dataset"
              icon={Database}
              tone="blue"
            />
            <StatCard
              label="Input features"
              value={data.total_features}
              note="Measurements used by the model"
              icon={SlidersHorizontal}
              tone="aqua"
            />
            <StatCard
              label="Potable samples"
              value={numberFormat.format(data.potable_count)}
              note="Potability class 1"
              icon={Droplets}
              tone="green"
            />
            <StatCard
              label="Missing measurements"
              value={numberFormat.format(missingTotal)}
              note="Across all input features"
              icon={Activity}
              tone="amber"
            />
          </section>

          <section className="analytics-charts">
            <ChartCard title="Class distribution" description="Actual counts reported by the analytics API">
              <div className="donut-wrap analytics-donut">
                <PlotChart
                  data={[
                    {
                      type: 'pie',
                      hole: 0.72,
                      labels: ['Potable', 'Non-potable'],
                      values: [data.potable_count, data.non_potable_count],
                      marker: { colors: ['#189878', '#ef8064'], line: { color: '#ffffff', width: 4 } },
                      textinfo: 'none',
                      hovertemplate: '%{label}<br>%{value:,} records<extra></extra>',
                    },
                  ]}
                  layout={{
                    margin: { t: 5, r: 5, b: 8, l: 5 },
                    showlegend: true,
                    legend: { orientation: 'h', x: 0.5, xanchor: 'center', y: -0.04 },
                    annotations: [{
                      text: numberFormat.format(data.total_records),
                      showarrow: false,
                      font: { size: 22, color: '#203d51' },
                    }],
                  }}
                />
              </div>
            </ChartCard>

            <ChartCard title="Missing values" description="Number of blank observations by feature">
              <PlotChart
                className="plot-tall"
                data={[
                  {
                    type: 'bar',
                    x: Object.keys(data.missing_values),
                    y: Object.values(data.missing_values),
                    marker: { color: '#43a5a0' },
                    hovertemplate: '%{x}<br>%{y:,} missing<extra></extra>',
                  },
                ]}
                layout={{
                  margin: { t: 15, r: 8, b: 68, l: 43 },
                  yaxis: { title: { text: 'Missing records' }, rangemode: 'tozero' },
                  xaxis: { tickangle: -30 },
                }}
              />
            </ChartCard>
          </section>

          <section className="panel">
            <div className="panel-heading table-panel-heading">
              <div>
                <h2>Feature summary</h2>
                <p>Descriptive statistics calculated from the source data</p>
              </div>
              <span className="table-count">{featureNames.length} FEATURES</span>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Feature</th>
                    <th scope="col">Missing</th>
                    <th scope="col">Observed</th>
                    <th scope="col">Mean</th>
                    <th scope="col">Std. dev.</th>
                    <th scope="col">Min</th>
                    <th scope="col">Median</th>
                    <th scope="col">Max</th>
                  </tr>
                </thead>
                <tbody>
                  {featureNames.map((feature) => {
                    const stats = data.feature_statistics[feature]
                    return (
                      <tr key={feature}>
                        <th scope="row">{feature}</th>
                        <td>{numberFormat.format(data.missing_values[feature] || 0)}</td>
                        <td>{numberFormat.format(stats.count)}</td>
                        <td>{formatValue(stats.mean)}</td>
                        <td>{formatValue(stats.std)}</td>
                        <td>{formatValue(stats.min)}</td>
                        <td>{formatValue(stats['50%'])}</td>
                        <td>{formatValue(stats.max)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="analysis-limits">
            <Info size={18} />
            <div>
              <strong>Distribution and correlation detail is not in the current API response.</strong>
              <p>
                Feature histograms and a correlation heatmap need row-level samples or
                computed correlation values. This page does not estimate or fabricate
                either from summary statistics.
              </p>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

export default DatasetAnalytics
