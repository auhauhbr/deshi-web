import { MODALITIES } from './reportMetrics.js'

export default function ReportFilters({ filters, onChange, programs = [] }) {
  return <div className="report-filters">
    <label>De<input type="date" value={filters.from} onChange={event => onChange({ ...filters, from: event.target.value })} /></label>
    <label>Até<input type="date" value={filters.to} onChange={event => onChange({ ...filters, to: event.target.value })} /></label>
    <label>Modalidade<select aria-label="Modalidade" value={filters.modality} onChange={event => onChange({ ...filters, modality: event.target.value, program: '' })}>
      <option value="">Qualquer modalidade</option>
      {MODALITIES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      <option value="unknown">Sem modalidade histórica</option>
    </select></label>
    {programs.length > 0 && <label>Programa<select aria-label="Programa" value={filters.program} onChange={event => onChange({ ...filters, program: event.target.value })}>
      <option value="">Todos</option>
      {programs.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>}
  </div>
}
