import ModalityIcon from '../../components/ModalityIcon.jsx'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, Dumbbell, Mail, MessageSquareText } from 'lucide-react'
import StudentProgress from '../Reports/StudentProgress.jsx'
import { duration as reportDuration, sessionStatus } from '../Reports/reportMetrics.js'
import FadeContent from '../../components/FadeContent.jsx'
import SlideTextButton from '../../components/kokonutui/slide-text-button.jsx'
import { getProfessionalStudentDashboard } from '../../services/studentDashboardService.js'
import { getStoredUser } from '../../services/authService.js'
import { programDraftKey, readProgramDraft } from '../../services/programDraft.js'
import './StudentProfile.css'

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })
const WEEK_RANGE_FORMATTER = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}

function getDateKey(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function getWeekDays(today, weekOffset = 0) {
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + weekOffset * 7)
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday)
    date.setDate(monday.getDate() + index)
    return date
  })
}

function formatWeekRange(weekDays) {
  const firstDay = weekDays[0]
  const lastDay = weekDays[6]
  const sameMonth = firstDay.getMonth() === lastDay.getMonth() && firstDay.getFullYear() === lastDay.getFullYear()
  const first = WEEK_RANGE_FORMATTER.format(firstDay).replace(' de ', ' ')
  const last = sameMonth ? String(lastDay.getDate()) : WEEK_RANGE_FORMATTER.format(lastDay).replace(' de ', ' ')
  const year = firstDay.getFullYear() === lastDay.getFullYear() ? lastDay.getFullYear() : `${firstDay.getFullYear()}–${lastDay.getFullYear()}`
  return `${first} – ${last} · ${year}`
}

function WeekChevron({ direction }) {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d={direction === 'previous' ? 'm14.5 5-7 7 7 7' : 'm9.5 5 7 7-7 7'} /></svg>
}

function getErrorMessage(error, fallback) {
  return error.response?.data?.mensagem || error.response?.data?.message || fallback
}

function StudentProfilePage() {
  const { studentId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [dashboard, setDashboard] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadedStudentId, setLoadedStudentId] = useState('')
  const [selectedTab, setActiveTab] = useState(null)
  const activeTab = selectedTab ?? (new URLSearchParams(location.search).get('aba') === 'evolucao' ? 'evolution' : 'overview')
  const [showAllSessions, setShowAllSessions] = useState(false)
  const [weekOffset, setWeekOffset] = useState(0)

  useEffect(() => {
    getProfessionalStudentDashboard(studentId).then((data) => {
      if (!data.student) setError('Aluno não encontrado ou sem vínculo ativo.')
      else { setDashboard(data); setError('') }
    }).catch((requestError) => setError(getErrorMessage(requestError, 'Não foi possível carregar os dados do aluno.'))).finally(() => {
      setLoadedStudentId(studentId)
      setLoading(false)
    })
  }, [studentId])

  const student = dashboard?.student
  const sessions = dashboard?.sessions || []
  const programs = dashboard?.programs || []
  const professionalId = getStoredUser()?.id
  const hasNewDraft = Boolean(readProgramDraft(programDraftKey(professionalId, studentId)))
  const completedSessions = sessions.filter((session) => sessionStatus(session).key === 'complete')
  const [now] = useState(() => new Date())
  const todayKey = getDateKey(now)
  const weekDays = getWeekDays(now, weekOffset)
  const completedByDay = new Map()
  completedSessions.forEach((session) => {
    const key = getDateKey(session.finishedAt || session.startedAt)
    if (key) completedByDay.set(key, (completedByDay.get(key) || 0) + 1)
  })
  const profileLoading = loading || loadedStudentId !== studentId
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const weekStart = new Date(now)
  weekStart.setHours(0, 0, 0, 0)
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7))
  const completedThisMonth = completedSessions.filter((session) => new Date(session.finishedAt || session.startedAt) >= monthStart).length
  const completedThisWeek = completedSessions.filter((session) => new Date(session.finishedAt || session.startedAt) >= weekStart).length
  const sessionsToShow = showAllSessions ? sessions : sessions.slice(0, 4)
  const studentImage = student?.photoUrl || student?.avatarUrl || student?.fotoUrl
  const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(now)
  const latestSession = sessions[0]
  const sessionComments = sessions.flatMap((session) => (session.activities || [])
    .filter((activity) => activity.execution?.comment?.trim())
    .map((activity) => ({
      comment: activity.execution.comment.trim(),
      activityName: activity.nome || 'Atividade',
      sessionId: session.id,
      programName: session.programName,
      date: activity.execution.executedAt || session.finishedAt || session.startedAt,
    })))
    .sort((first, second) => new Date(second.date) - new Date(first.date))
  const latestComment = sessionComments[0]
  const LatestFeedbackContainer = latestComment ? Link : 'section'
  const latestFeedbackProps = latestComment
    ? { to: `/professional/sessions/${encodeURIComponent(latestComment.sessionId)}`, state: { from: location.pathname }, 'aria-label': `Abrir sessão com comentário sobre ${latestComment.activityName}` }
    : {}

  function formatDate(value, options = { day: '2-digit', month: 'short' }) {
    if (!value) return 'Data não registrada'
    return new Intl.DateTimeFormat('pt-BR', options).format(new Date(value)).replace('.', '')
  }

  function formatDuration(session) {
    if (!session.finishedAt) return session.status === 'IN_PROGRESS' ? 'Em andamento' : 'Duração não registrada'
    return reportDuration(session.timing?.elapsedMs ?? (new Date(session.finishedAt) - new Date(session.startedAt)))
  }

  return <main className="students-page student-detail-page">
    <div className="students-page__container">
      <header className="student-detail-toolbar"><button className="student-detail-back" type="button" onClick={() => navigate('/alunos')} aria-label="Voltar para alunos"><ArrowLeft size={18} /></button><span>Perfil do aluno</span><span className="student-detail-toolbar__spacer" /></header>
      {profileLoading ? <p className="students-message">Carregando perfil do aluno…</p> : error ? <p className="students-message students-message--error" role="alert">{error}</p> : <>
        <section className="student-profile-hero" aria-label="Perfil do aluno">
          {studentImage ? <img className="student-profile-hero__avatar" src={studentImage} alt={`Foto de ${student.name}`} /> : <span className="student-profile-hero__avatar student-profile-hero__avatar--fallback" aria-hidden="true">{initials(student.name)}</span>}
          <div className="student-profile-hero__copy"><p className="students-eyebrow">ALUNO VINCULADO</p><h1 className="student-detail-name">{student.name}</h1><div className="student-profile-hero__details">{student.email && <span><Mail size={15} aria-hidden="true" />{student.email}</span>}{student.createdAt && <span><CalendarDays size={15} aria-hidden="true" />Na DESHI desde {formatDate(student.createdAt, { month: 'short', year: 'numeric' })}</span>}</div></div>
        </section>

        <div className="student-view-switch" role="tablist" aria-label="Visão do aluno">
          <button type="button" role="tab" aria-selected={activeTab === 'overview'} className={activeTab === 'overview' ? 'is-active' : ''} onClick={() => setActiveTab('overview')}>Visão geral</button>
          <button type="button" role="tab" aria-selected={activeTab === 'evolution'} className={activeTab === 'evolution' ? 'is-active' : ''} onClick={() => setActiveTab('evolution')}>Evolução</button>
        </div>

        {activeTab === 'overview' ? <div role="tabpanel" className="student-detail-content">
          <section className="student-period-stats" aria-label="Frequência de treinos">
            <article><strong>{completedThisMonth}</strong><span>treinos em {monthName}</span><small>{completedSessions.length} no histórico total</small></article>
            <article><strong>{completedThisWeek}</strong><span>nesta semana</span><small>Semana iniciada na segunda</small></article>
            <article className="student-period-stats__last"><Clock3 size={17} aria-hidden="true" /><span>Último treino</span><strong>{latestSession ? formatDate(latestSession.finishedAt || latestSession.startedAt, { day: '2-digit', month: 'short' }) : '—'}</strong><small>{latestSession ? formatDuration(latestSession) : 'Ainda sem sessões'}</small></article>
          </section>

          <LatestFeedbackContainer className={`student-latest-feedback${latestComment ? ' student-latest-feedback--link' : ''}`} aria-labelledby="student-latest-feedback-title" {...latestFeedbackProps}>
            <div className="student-latest-feedback__icon"><MessageSquareText size={18} aria-hidden="true" /></div>
            <div className="student-latest-feedback__body">
              <div className="student-latest-feedback__heading"><h2 id="student-latest-feedback-title">Retorno mais recente</h2>{latestComment && <ArrowRight className="student-latest-feedback__arrow" size={17} aria-hidden="true" />}</div>
              {latestComment ? <><blockquote>“{latestComment.comment}”</blockquote><div className="student-latest-feedback__meta"><span className="student-latest-feedback__source">{latestComment.activityName}{latestComment.programName ? ` · ${latestComment.programName}` : ''}</span><time dateTime={new Date(latestComment.date).toISOString()}>{formatDate(latestComment.date)}</time></div></> : <p className="student-latest-feedback__empty">Os comentários deixados ao concluir uma atividade aparecerão aqui.</p>}
            </div>
          </LatestFeedbackContainer>

          <section className="student-week-calendar-card" aria-labelledby="student-week-calendar-title">
            <div className="student-week-calendar-card__heading">
              <div><p className="students-eyebrow">CONSTÂNCIA</p><h2 id="student-week-calendar-title">Treinos nesta semana</h2></div>
              <div className="student-week-calendar-navigation" aria-label="Navegar entre semanas">
                <button type="button" onClick={() => setWeekOffset((offset) => offset - 1)} aria-label="Ver semana anterior"><WeekChevron direction="previous" /></button>
                <span aria-live="polite">{formatWeekRange(weekDays)}</span>
                <button type="button" onClick={() => setWeekOffset((offset) => offset + 1)} aria-label="Ver próxima semana"><WeekChevron direction="next" /></button>
              </div>
            </div>
            <div className="student-week-calendar" role="list" aria-label={`Sessões concluídas na semana ${formatWeekRange(weekDays)}`}>
              {weekDays.map((date) => {
                const key = getDateKey(date)
                const completedCount = completedByDay.get(key) || 0
                const isToday = key === todayKey
                const weekday = WEEKDAY_FORMATTER.format(date).replace('.', '')
                return <div className={`student-week-calendar__day${isToday ? ' is-today' : ''}${completedCount ? ' has-session' : ''}`} key={key} role="listitem" aria-label={`${weekday}, ${date.getDate()}${completedCount ? `: ${completedCount} ${completedCount === 1 ? 'sessão concluída' : 'sessões concluídas'}` : ''}${isToday ? ', hoje' : ''}`}>
                  <span className="student-week-calendar__weekday" aria-hidden="true">{weekday}</span>
                  <span className="student-week-calendar__number" aria-hidden="true">{date.getDate()}</span>
                  <span className="student-week-calendar__marker" aria-hidden="true">{completedCount > 1 ? completedCount : completedCount === 1 ? '✓' : ''}</span>
                </div>
              })}
            </div>
            <p className="student-week-calendar-card__note">Os dias marcados indicam sessões concluídas pelo aluno.</p>
          </section>

          <section className="student-detail-section">
            <div className="student-detail-section__heading"><div><p className="students-eyebrow">PRESCRIÇÃO</p><h2>Programas de treino</h2></div><span className="student-detail-count">{programs.length}</span></div>
            {programs.length ? <FadeContent className="student-program-list" trigger="mount" duration={0.36} stagger={0.045}>{programs.map((program, index) => {
              const hasDraft = Boolean(readProgramDraft(programDraftKey(professionalId, studentId, program.id)))
              return <Link className="student-program-card" key={program.id} to={`/alunos/${studentId}/programas/${program.id}/editar`} aria-label={hasDraft ? `Retomar rascunho de ${program.nome}` : `Editar programa ${program.nome}`}>
              <span className={`student-program-card__mark student-program-card__mark--${index % 4}`}><ModalityIcon modalityId={program.modalidadeId} modalityName={program.modalidade?.nome} size={19} />{(program.iconeUrl || program.iconUrl) && <img src={program.iconeUrl || program.iconUrl} alt="" onError={(event) => { event.currentTarget.style.opacity = '0' }} />}</span><span className="student-program-card__copy"><strong>{program.nome}</strong><span>{program.atividades?.length || 0} {(program.atividades?.length || 0) === 1 ? 'atividade' : 'atividades'}{program.modalidade?.nome ? ` · ${program.modalidade.nome}` : ''}</span></span><span className="student-program-card__meta"><span>Criado em</span><strong>{formatDate(program.criadoEm || program.createdAt)}</strong></span><span className="student-program-card__action" aria-hidden="true">{hasDraft ? 'Retomar' : 'Editar'} <ArrowRight size={15} /></span>
              </Link>
            })}</FadeContent> : <div className="student-detail-empty"><span className="student-detail-empty__icon" aria-hidden="true"><Dumbbell size={19} /></span><strong>Nenhum programa por aqui</strong><span>Crie o primeiro treino deste aluno para começar o acompanhamento.</span></div>}
            <SlideTextButton className="student-add-program" text={hasNewDraft ? 'Retomar rascunho' : 'Adicionar treino'} hoverText={hasNewDraft ? 'Continuar montagem' : 'Montar novo programa'} to={`/alunos/${studentId}/programas/novo`} animateIn={false} />
          </section>

          <section className="student-detail-section">
            <div className="student-detail-section__heading"><div><p className="students-eyebrow">HISTÓRICO</p><h2>Últimas sessões</h2></div><span className="student-detail-count">{sessions.length}</span></div>
            {sessionsToShow.length ? <FadeContent className="student-session-list" trigger="mount" duration={0.34} stagger={0.04}>{sessionsToShow.map((session) => {
              const completedActivities = session.activities?.filter((activity) => activity.status === 'COMPLETED').length || 0
              const totalActivities = session.activities?.length || 0
              return <Link className="student-session-card" key={session.id} to={`/professional/sessions/${encodeURIComponent(session.id)}`} state={{ from: location.pathname }} aria-label={`Ver detalhes da sessão ${session.programName || 'de treino'}, ${formatDate(session.startedAt, { day: '2-digit', month: 'short', year: 'numeric' })}`}><span className={`student-session-card__mark student-session-card__mark--${session.status.toLowerCase()}`} aria-hidden="true">{session.status === 'COMPLETED' ? <Check size={18} /> : session.status === 'IN_PROGRESS' ? <ArrowRight size={17} /> : <Clock3 size={17} />}</span><span className="student-session-card__copy"><strong>{session.programName || 'Título histórico indisponível'}</strong><span>{formatDate(session.startedAt, { day: '2-digit', month: 'short', year: 'numeric' })} · {totalActivities ? `${completedActivities} de ${totalActivities} atividades` : 'Atividades não registradas'}</span></span><span className="student-session-card__meta"><strong>{formatDuration(session)}</strong><span>{sessionStatus(session).label}</span></span><ArrowRight className="student-session-card__open" size={17} aria-hidden="true" /></Link>
            })}</FadeContent> : <div className="student-detail-empty"><span className="student-detail-empty__icon" aria-hidden="true"><Clock3 size={18} /></span><strong>Sem sessões registradas</strong><span>Quando o aluno iniciar um treino, o histórico aparecerá aqui.</span></div>}
            {sessions.length > 4 && <button className="student-history-toggle" type="button" onClick={() => setShowAllSessions((value) => !value)}>{showAllSessions ? 'Mostrar menos' : 'Ver histórico completo'}</button>}
          </section>
        </div> : <div role="tabpanel" className="student-detail-content student-evolution">
          <StudentProgress key={studentId} studentId={studentId} bodyMetrics={dashboard.bodyMetrics} />
        </div>}
      </>}
    </div>
  </main>
}

export default StudentProfilePage
