import { Link } from 'react-router-dom'
import { ArrowRight, Check, Copy, Play, Plus } from 'lucide-react'
import ExerciseMedia from './ExerciseMedia.jsx'

export default function ActivityListItem({ atividade, modalidade, onToggle, onInspect, selected = false, alreadyAdded = false, returnState, returnTo = '/atividades', detailPath, showDetailsLabel = false, canPersonalize = false, style }) {
  const { nome, descricao, midiaUrl, grupoMuscular, origem } = atividade
  const emptyThumbnail = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <circle cx="9" cy="9" r="2" />
    <path d="m4 18 5-5 4 3 3-5 4 7" />
  </svg>

  const content = <>
        <div className="activity-thumbnail">
          {midiaUrl ? (
            <ExerciseMedia src={midiaUrl} alt={`Demonstração de ${nome}`} preview className="activity-thumbnail-media" fallback={emptyThumbnail} />
          ) : (
            emptyThumbnail
          )}
        </div>
        <div className="activity-info">
          <h2 className="activity-name">{nome}</h2>
          <p className="activity-modality">{modalidade}{grupoMuscular ? ` · ${grupoMuscular}` : ''}</p>
          {origem === 'PERSONALIZADA' && <span className="activity-custom-label">Minha atividade</span>}
          {descricao && <p className="activity-description">{descricao}</p>}
        </div>
        <div className="activity-actions">
          {origem === 'PADRAO' && <span className="activity-origin">Padrão</span>}
          {onToggle
            ? <span className="activity-add-label">{alreadyAdded || selected ? <><Check size={17} aria-hidden="true" />{alreadyAdded ? 'Adicionada' : 'Selecionada'}</> : <><Plus size={17} aria-hidden="true" />Disponível</>}</span>
            : <>{showDetailsLabel && <span className="activity-details-label">Detalhes</span>}<ArrowRight className="navigation-chevron" size={19} aria-hidden="true" /></>}
        </div>
  </>

  const to = detailPath || `/biblioteca/atividades/${encodeURIComponent(atividade.id)}`
  return <li className={onToggle ? 'activity-selection-row' : undefined}>
    {onToggle ? <>
      <button className={`activity-row activity-row--button${alreadyAdded ? ' is-added' : ''}${selected ? ' is-selected' : ''}`}
        style={style} type="button" disabled={alreadyAdded} aria-pressed={selected || alreadyAdded}
        aria-label={alreadyAdded ? `${nome} já adicionada ao programa` : `Selecionar ${nome}`}
        onClick={() => onToggle(atividade)}>{content}</button>
      {midiaUrl && <Link className="activity-selection-preview" to={to} state={{ returnTo, returnState, atividade }} onClick={onInspect}
        aria-label={`Ver demonstração de ${nome}`}><Play size={17} aria-hidden="true" /></Link>}
    </> : <Link className="activity-row" style={style} to={to} state={{ returnTo, atividade }} aria-label={`Ver detalhes de ${nome}`}>{content}</Link>}
    {canPersonalize && <Link className="activity-personalize-link" to={`/atividades/${encodeURIComponent(atividade.id)}/personalizar`}
      state={{ returnTo, returnState, atividade }} onClick={onInspect} aria-label={`Personalizar exercício ${nome}`}>
      <Copy size={15} aria-hidden="true" /> Personalizar exercício
    </Link>}
  </li>
}
