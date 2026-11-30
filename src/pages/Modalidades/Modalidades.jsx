import { useLocation, useNavigate } from 'react-router-dom'
import { useModalidadesCatalogo } from '../../hooks/useModalidadesCatalogo.js'
import ModalidadesSelection from './ModalidadesSelection.jsx'
import './Modalidades.css'

export default function ModalidadesPage() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const mine = useModalidadesCatalogo({ includeGlobal: 'always' })
  const { global } = mine
  const firstAccess = state?.firstAccess && !mine.loading && !mine.error && mine.modalidades.length === 0
  const returnTo = state?.returnTo
  const returnPath = typeof returnTo === 'string' && /^\/(biblioteca|atividades(\/nova)?)(\?|$)/.test(returnTo)
    ? returnTo
    : '/home'

  return <main className="modalidades-page">
    <div className="modalidades-page__container">
      <header className="modalidades-page__header">
        {firstAccess && <span className="modalidades-page__step">PRIMEIRO ACESSO</span>}
        <h1>{firstAccess ? 'Conte pra gente o que você ensina.' : 'Minhas modalidades'}</h1>
        <p>Escolha suas modalidades para organizarmos sua área profissional do seu jeito.</p>
      </header>
      {mine.loading ? <p className="modalidades-state" role="status">Carregando suas modalidades…</p>
        : <ModalidadesSelection
            catalog={global.modalidades}
            loading={global.loading}
            loadError={mine.error || global.error}
            retryLoad={mine.error ? mine.retry : global.retry}
            initial={mine.modalidades}
            saveLabel="Salvar e continuar"
            onSaved={() => navigate(returnPath, { replace: true, state: state?.returnState })}
          />}
      <p className="modalidades-page__footnote">Sua seleção ajuda a preparar o espaço de trabalho.</p>
    </div>
  </main>
}
