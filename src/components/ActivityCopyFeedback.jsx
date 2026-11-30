import { METRICAS_ATIVIDADE } from '../utils/metricas-atividade.js'

export default function ActivityCopyFeedback({ result }) {
  if (!result) return null
  const labels = (keys) => keys.map((key) => METRICAS_ATIVIDADE[key]?.label ?? key).join(', ')
  const messages = {
    reaproveitadas: 'Metas habituais copiadas.',
    incompativeis: 'As metas habituais precisam de revisão.',
    indisponiveis: 'Esta atividade ficou sem metas habituais disponíveis para copiar.',
  }
  return <p className="feedback" role="status">
    {messages[result.estado]}
    {result.omitidas?.length > 0 && ` Valores ignorados: ${labels(result.omitidas)}.`}
    {result.pendentes?.length > 0 && ` Metas obrigatórias pendentes: ${labels(result.pendentes)}.`}
  </p>
}
