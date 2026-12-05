import createPlotlyComponent from 'react-plotly.js/factory'
import Plotly from 'plotly.js/lib/core'
import bar from 'plotly.js/lib/bar'
import pie from 'plotly.js/lib/pie'

Plotly.register([bar, pie])

const Plot = createPlotlyComponent(Plotly)

function ChartCard({ title, description, children, className = '' }) {
  return (
    <section className={`panel chart-panel ${className}`}>
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

export function PlotChart({ data, layout, className = '' }) {
  return (
    <Plot
      className={`plot-chart ${className}`}
      data={data}
      layout={{
        autosize: true,
        margin: { t: 12, r: 12, b: 42, l: 42 },
        paper_bgcolor: 'rgba(255,255,255,0)',
        plot_bgcolor: 'rgba(255,255,255,0)',
        font: { family: 'Inter, ui-sans-serif, system-ui, sans-serif', color: '#607284', size: 11 },
        xaxis: { automargin: true, gridcolor: '#edf2f5', zerolinecolor: '#edf2f5' },
        yaxis: { automargin: true, gridcolor: '#edf2f5', zerolinecolor: '#edf2f5' },
        showlegend: false,
        ...layout,
      }}
      config={{ displayModeBar: false, responsive: true }}
      useResizeHandler
      style={{ width: '100%', height: '100%' }}
    />
  )
}

export default ChartCard
