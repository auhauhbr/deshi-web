import { useId } from 'react'
import { METRICAS_ATIVIDADE } from '../../utils/metricas-atividade.js'

export default function ActivityFieldOptions({ campos, original = campos, onChange, disabled }) {
  const id = useId()
  const selected = new Map(campos.map((field) => [field.chave, field]))
  const inherited = new Map(original.map((field) => [field.chave, field]))

  return <fieldset className="metric-options" disabled={disabled} aria-describedby={id + '-help'}>
    <legend>Definir informações da atividade</legend>
    <p id={id + '-help'} className="activity-form-help">Escolha as métricas e marque as obrigatórias. A definição fica fixa depois de salvar.</p>
    <div className="metric-selection-summary"><strong>{campos.length}</strong><span>{campos.length === 1 ? 'campo selecionado' : 'campos selecionados'}</span></div>
    {Object.entries(METRICAS_ATIVIDADE).map(([chave, { label, tipo, unidade, min }]) => {
      const field = selected.get(chave)
      return <div className="metric-option" key={chave}>
        <label htmlFor={id + '-choose-' + chave}>
          <input id={id + '-choose-' + chave} type="checkbox" checked={Boolean(field)} onChange={(event) => {
            onChange(event.target.checked
              ? [...campos, inherited.get(chave) ?? { chave, tipo, unidade, min, obrigatorio: false }]
              : campos.filter((item) => item.chave !== chave))
          }} />
          {label}
        </label>
        {field && <label className="metric-required" htmlFor={id + '-required-' + chave}>
          <input id={id + '-required-' + chave} type="checkbox" checked={field.obrigatorio} aria-label={label + ': obrigatório'}
            onChange={(event) => onChange(campos.map((item) => item.chave === chave ? { ...item, obrigatorio: event.target.checked } : item))} />
          Obrigatório
        </label>}
      </div>
    })}
  </fieldset>
}
