import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useModalidadesCatalogo } from '../../hooks/useModalidadesCatalogo.js'
import { getStoredUser } from '../../services/authService.js'
import ProgramReuseDialog, { ProgramReuseDestination, ProgramSources, TemplateCategories } from './ProgramReuseDialog.jsx'
import './TrainingProgramEditor.css'

export default function WorkoutTemplates() {
  const location = useLocation()
  const navigate = useNavigate()
  const [kind, setKind] = useState(location.state?.own ? 'own' : 'official')
  const [source, setSource] = useState(null)
  const [choosing, setChoosing] = useState(false)
  const catalog = useModalidadesCatalogo({ includeGlobal: 'always' })
  const professionalId = getStoredUser()?.id
  const enabled = new Set(catalog.modalidades.map(({ id }) => id))
  const modalityNames = new Map([...catalog.global.modalidades, ...catalog.modalidades].map(({ id, nome }) => [id, nome]))
  const props = { kind, professionalId, enabled, modalityNames }

  return <main className="training-program-page">
    <div className="training-program-page__container">
      <header className="training-program-header">
        <Link className="training-program-back" to="/biblioteca">Voltar à biblioteca</Link>
        <h1>Modelos de treino</h1>
        <Link className="secondary-button compact-button" to="/modelos/novo">Criar modelo</Link>
      </header>
      {location.state?.message && <p className="feedback success" role="status">{location.state.message}</p>}
      <section className="training-program-section" aria-label="Catálogo de modelos">
        <TemplateCategories kind={kind} onChange={setKind} />
        <ProgramSources key={kind} {...props} onSelect={setSource} manage />
      </section>
      {source && (choosing
        ? <ProgramReuseDestination sourceId={source} onClose={() => setChoosing(false)}
          onChoose={(student) => navigate(`/alunos/${encodeURIComponent(student)}/programas/novo`, {
            state: { reuseSourceId: source, reuseKind: kind }
          })} />
        : <ProgramReuseDialog {...props} sourceId={source} onClose={() => setSource(null)}
          onChooseDestination={() => setChoosing(true)} modalitiesLoading={catalog.loading}
          modalityError={catalog.error} retryModalities={catalog.retry} />)}
    </div>
  </main>
}
