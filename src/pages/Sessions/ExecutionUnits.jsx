import { clock, executionSummary, executionUnits } from './sessionExecution.js'

export default function ExecutionUnits({ activity, units = executionUnits(activity), round }) {
  if (!units.length) return null
  const kind = activity.execution?.unit ? 'Atividade' :
    round || Object.hasOwn(activity.prescribed ?? {}, 'rounds') || units.some(unit => Object.hasOwn(unit.values, 'duracaoRoundSegundos')) ? 'Round' : 'Série'
  return <ol className="session-unit-list">
    {units.map((unit) => <li key={unit.number ?? 'atividade'}>
      <strong>{kind}{kind !== 'Atividade' && unit.number ? ' ' + unit.number : ''}</strong>
      {executionSummary(unit.values).map((metric) => <span key={metric}>{metric}</span>)}
      {unit.durationMs !== undefined && <span>Execução {clock(unit.durationMs)}</span>}
      {unit.pauseMs > 0 && <span>Pausa {clock(unit.pauseMs)}</span>}
      {unit.restMs !== undefined && <span>Descanso {clock(unit.restMs)}</span>}
    </li>)}
  </ol>
}
