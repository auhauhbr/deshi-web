import { useEffect, useRef, useState } from 'react'
import StudentHeader from '../../components/StudentHeader.jsx'
import BrandLogo from '../../components/BrandLogo.jsx'
import AppBottomNav from '../../components/AppBottomNav.jsx'
import StudentButton from '../../components/StudentButton.jsx'
import { getApiErrorMessage, getStoredUser } from '../../services/authService.js'
import { api } from '../../services/api.js'
import '../Sessions/StartSession.css'
import '../Home/Home.css'
import './AcceptInvite.css'

const CODE_CHARACTERS = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{0,8}$/
const ACCEPTED_TICKET_STORAGE_PREFIX = 'deshi.accepted-ticket.'

function getAcceptedTickets(studentId) {
  if (!studentId) return []
  try {
    const saved = JSON.parse(localStorage.getItem(`${ACCEPTED_TICKET_STORAGE_PREFIX}${studentId}`) || 'null')
    if (Array.isArray(saved)) return saved
    return saved && typeof saved === 'object' ? [saved] : []
  } catch {
    return []
  }
}

function matchesProfessional(ticket, professional) {
  return (ticket?.professionalId && professional?.id === ticket.professionalId)
    || (ticket?.professionalEmail && professional?.email === ticket.professionalEmail)
}

function TrainingPass({ student, professional, code, accepted, onAccept, isAccepting }) {
  if (!professional) return null

  return (
    <section className={`training-pass${accepted ? ' is-active' : ''}`} aria-labelledby={`training-pass-title-${professional.id}`}>
      <div className="training-pass-main">
        <div className="training-pass-topline">
          <span className="training-pass-brand"><BrandLogo className="training-pass-logo" variant="dark" /><span>TRAINING</span></span>
          <span className="training-pass-status"><i />{accepted ? 'VÍNCULO ATIVO' : 'CONVITE PENDENTE'}</span>
        </div>
        <h2 id={`training-pass-title-${professional.id}`}>Passe de treino</h2>
        <div className="training-pass-route">
          <div className="training-pass-person">
            <span>ALUNO</span>
            <strong>{student?.name || 'Você'}</strong>
          </div>
          <div className="training-pass-connector" aria-hidden="true"><span>✦</span></div>
          <div className="training-pass-person training-pass-destination">
            <span>PROFISSIONAL</span>
            <strong>{professional.name || 'Seu profissional'}</strong>
          </div>
        </div>
        <div className="training-pass-details">
          <div><span>PROFISSIONAL</span><strong>{professional.email || 'Convite Deshi'}</strong></div>
          <div><span>CÓDIGO</span><strong className="training-pass-code" title={code ? undefined : 'O código histórico deste vínculo não está disponível.'}>{code || 'ATIVO'}</strong></div>
          <div><span>MODALIDADE</span><strong>Treinamento</strong></div>
        </div>
        {!accepted && (
          <StudentButton variant="primary" type="button" particles className="invite-accept-button" onClick={onAccept} busy={isAccepting}>
            {isAccepting ? 'Confirmando vínculo...' : 'Aceitar convite'}
          </StudentButton>
        )}
      </div>
      <div className="training-pass-stub" aria-label={code ? `Código do convite ${code}` : 'Passe de vínculo ativo'}>
        <span className="training-pass-stub-label">PASSE DE ACESSO</span>
        <div className="training-pass-barcode" aria-hidden="true" />
        <strong>{code || 'ATIVO'}</strong>
        <span>{accepted ? 'TREINO LIBERADO' : 'AGUARDANDO ACEITE'}</span>
      </div>
    </section>
  )
}

function AcceptInvitePage() {
  const student = getStoredUser()
  const [code, setCode] = useState('')
  const [invite, setInvite] = useState(null)
  const [activeProfessionals, setActiveProfessionals] = useState([])
  const [linksResult, setLinksResult] = useState(null)
  const [linksAttempt, setLinksAttempt] = useState(0)
  const [lookupAttempt, setLookupAttempt] = useState(0)
  const [message, setMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isAccepting, setIsAccepting] = useState(false)
  const [isCuttingTicket, setIsCuttingTicket] = useState(false)
  const [isAddingProfessional, setIsAddingProfessional] = useState(false)
  const linksRequest = useRef(null)
  const lookupQueue = useRef(Promise.resolve())
  const isLoadingLinks = linksResult?.attempt !== linksAttempt
  const linksError = linksResult?.error
  const isCodeInvalid = !CODE_CHARACTERS.test(code)
  const canLookup = !isCodeInvalid && code.length === 8

  useEffect(() => {
    if (student?.profile !== 'STUDENT') return undefined

    const request = new AbortController()
    linksRequest.current = request
    const { signal } = request
    api.get('/vinculos/profissionais', { signal, skipGlobalLoading: true })
      .then(({ data }) => {
        if (signal.aborted) return
        setActiveProfessionals(Array.isArray(data) ? data : [])
        setLinksResult({ attempt: linksAttempt, error: '' })
      })
      .catch((error) => {
        if (signal.aborted) return
        setLinksResult({
          attempt: linksAttempt,
          error: getApiErrorMessage(error, 'Não foi possível carregar seus profissionais vinculados.'),
        })
      })

    return () => request.abort()
  }, [student?.id, student?.profile, linksAttempt])

  useEffect(() => {
    if (!canLookup) return undefined

    let isCurrent = true
    let cutTimeout
    // Espera a consulta anterior terminar e ignora códigos substituídos durante a espera.
    lookupQueue.current = lookupQueue.current.then(async () => {
      if (!isCurrent) return

      try {
        const { data } = await api.get(`/vinculos/convites/${encodeURIComponent(code)}`, { skipGlobalLoading: true })
        if (!isCurrent) return

        const professional = data?.profissional ?? data?.convite?.profissional
        if (!professional) {
          setMessage('Não foi possível carregar os dados do profissional deste convite.')
          return
        }
        setInvite({ ...data, profissional: professional })
        setIsCuttingTicket(true)
        cutTimeout = window.setTimeout(() => setIsCuttingTicket(false), 1350)
      } catch (error) {
        if (isCurrent) setMessage(getApiErrorMessage(error, 'Não foi possível consultar este convite.'))
      } finally {
        if (isCurrent) setIsLoading(false)
      }
    })

    return () => {
      isCurrent = false
      window.clearTimeout(cutTimeout)
    }
  }, [code, canLookup, lookupAttempt])

  function updateCode(value) {
    setCode(value)
    setInvite(null)
    setMessage('')
    setIsLoading(value.length === 8 && CODE_CHARACTERS.test(value))
    setIsCuttingTicket(false)
  }

  function handleCodeChange(event) {
    const value = event.target.value.toUpperCase().replace(/\s/g, '')
    if (value === code) return
    updateCode(value)
  }

  function handleLookup(event) {
    event.preventDefault()
    if (isLoading || isAccepting || invite) return
    if (!canLookup) {
      setMessage('Digite os 8 caracteres do código enviado pelo profissional.')
      return
    }

    setIsLoading(true)
    setMessage('')
    setLookupAttempt((attempt) => attempt + 1)
  }

  async function handleAccept() {
    if (!pendingProfessional || isAccepting) return
    setIsAccepting(true)
    setMessage('')
    try {
      await api.post(`/vinculos/convites/${encodeURIComponent(code)}/aceitar`, undefined, { skipGlobalLoading: true })
      linksRequest.current?.abort()
      setActiveProfessionals((current) => [
        ...current.filter((item) => item.id !== pendingProfessional.id),
        pendingProfessional,
      ])
      setIsAddingProfessional(false)
      updateCode('')
      try {
        const savedTickets = getAcceptedTickets(student.id).filter((ticket) => !matchesProfessional(ticket, pendingProfessional))
        savedTickets.push({
          code,
          professionalId: pendingProfessional.id,
          professionalEmail: pendingProfessional.email,
        })
        localStorage.setItem(`${ACCEPTED_TICKET_STORAGE_PREFIX}${student.id}`, JSON.stringify(savedTickets))
      } catch {
        // Mantém a confirmação nesta visita; a consulta à API ainda recupera o vínculo ativo.
      }
      setLinksAttempt((attempt) => attempt + 1)
    } catch (error) {
      setMessage(getApiErrorMessage(error, 'Não foi possível aceitar o convite.'))
    } finally {
      setIsAccepting(false)
    }
  }

  const savedTickets = getAcceptedTickets(student?.id)
  const invitedProfessional = invite?.profissional
  const alreadyLinked = invitedProfessional && activeProfessionals.some((professional) => matchesProfessional({
    professionalId: invitedProfessional.id,
    professionalEmail: invitedProfessional.email,
  }, professional))
  const pendingProfessional = alreadyLinked ? null : invitedProfessional
  const formError = isCodeInvalid ? 'Confira os 8 caracteres do código enviado pelo profissional.' : message

  return (
    <main className="start-session-page invite-page">
      <StudentHeader className="invite-header" />

      <section className="invite-content" aria-labelledby="invite-title">
        <div className="invite-card">
          <p className="invite-eyebrow">CONEXÃO COM SEU PROFISSIONAL</p>
          <h1 id="invite-title">Vincular profissional</h1>
          <p className="invite-description">Digite o código de convite que seu profissional compartilhou com você.</p>

          {student?.profile === 'STUDENT' && isLoadingLinks && <p className="invite-links-loading" role="status">Carregando seus vínculos...</p>}
          {student?.profile === 'STUDENT' && linksError && !isLoadingLinks && (
            <div className="invite-links-error" role="alert">
              <p>{linksError}</p>
              <StudentButton variant="secondary" onClick={() => setLinksAttempt((attempt) => attempt + 1)}>Tentar novamente</StudentButton>
            </div>
          )}

          {activeProfessionals.length > 0 && !isAddingProfessional && !code ? (
            <div className="invite-active-actions">
              <p className="invite-confirmation" role="status">{activeProfessionals.length === 1 ? 'Vínculo ativo! Seu profissional já pode acompanhar seus treinos.' : `${activeProfessionals.length} vínculos ativos. Seus profissionais já podem acompanhar seus treinos.`}</p>
              <StudentButton variant="secondary" onClick={() => { updateCode(''); setIsAddingProfessional(true) }}>
                Vincular outro profissional
              </StudentButton>
            </div>
          ) : (
            <>
              <form className={`invite-form${isCuttingTicket ? ' is-cutting' : ''}`} onSubmit={handleLookup}>
                <div className="invite-form-body">
                  <label htmlFor="invite-code">Código do convite</label>
                  <div className="invite-input-row">
                    <input
                      id="invite-code"
                      name="code"
                      type="text"
                      value={code}
                      onChange={handleCodeChange}
                      placeholder="EX: 4K8M2PQT"
                      autoComplete="off"
                      autoCapitalize="characters"
                      readOnly={isAccepting}
                      aria-invalid={isCodeInvalid || undefined}
                      aria-describedby="invite-code-hint"
                    />
                  </div>
                  <span id="invite-code-hint" className="invite-hint">O código tem 8 letras ou números.</span>
                </div>
                <div className="invite-code-stub">
                  <span>DESHI PASS</span>
                  <StudentButton variant="icon" type="submit" aria-label="Confirmar código do convite" busy={isLoading} disabled={isAccepting || Boolean(invite) || !canLookup}>
                    {isLoading ? <span className="invite-check-loading" aria-hidden="true">…</span> : <span aria-hidden="true">✓</span>}
                  </StudentButton>
                  <strong>CONVITE</strong>
                </div>
                {isCuttingTicket && <span className="invite-scissors" aria-hidden="true">✂</span>}
              </form>

              <p className="invite-lookup-status" role="status">
                {isLoading ? 'Consultando convite…' : pendingProfessional ? 'Convite encontrado. Confira o passe de treino.' : alreadyLinked ? 'Você já está vinculado a este profissional.' : ''}
              </p>
              {formError && <p className="invite-message" role="alert">{formError}</p>}
              {activeProfessionals.length > 0 && (
                <StudentButton variant="secondary" className="invite-cancel-add" disabled={isAccepting} onClick={() => { setIsAddingProfessional(false); updateCode('') }}>
                  Voltar ao passe ativo
                </StudentButton>
              )}

            </>
          )}

          {(activeProfessionals.length > 0 || pendingProfessional) && (
            <div className="training-pass-list" aria-label="Passes de profissionais">
              {activeProfessionals.map((professional) => {
                const savedTicket = savedTickets.find((ticket) => matchesProfessional(ticket, professional))
                return <TrainingPass
                  key={professional.id}
                  student={student}
                  professional={professional}
                  code={professional.codigoConvite || savedTicket?.code || ''}
                  accepted
                />
              })}
              {pendingProfessional && <TrainingPass
                key={`pending-${pendingProfessional.id}`}
                student={student}
                professional={pendingProfessional}
                code={code}
                onAccept={handleAccept}
                isAccepting={isAccepting}
              />}
            </div>
          )}
        </div>
      </section>
      <AppBottomNav active="invite" />
    </main>
  )
}

export default AcceptInvitePage
