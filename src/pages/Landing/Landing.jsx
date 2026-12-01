import { useEffect, useState } from 'react'
import { Activity, ArrowRight, ClipboardCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import BrandLogo from '../../components/BrandLogo.jsx'
import AnimatedContent from '../../components/AnimatedContent.jsx'
import BorderGlow from '../../components/BorderGlow.jsx'
import CodeSlots from '../../components/CodeSlots.jsx'
import DriftWall from '../../components/DriftWall.jsx'
import Grainient from '../../components/Grainient.jsx'
import VariableProximity from '../../components/VariableProximity.jsx'
import SlideTextButton from '../../components/kokonutui/slide-text-button.jsx'
import { MarkerText, Mark } from '../../components/kokonutui/marker-text.jsx'
import BackgroundPaths from '../../components/kokonutui/background-paths.jsx'
import ScrollStack, { ScrollStackItem } from '../../components/ScrollStack.jsx'
import landingCard1 from '../../assets/landing-cards/deshi-img-1.png'
import landingCard2 from '../../assets/landing-cards/deshi-img-2.png'
import landingCard3 from '../../assets/landing-cards/deshi-img-3.png'
import landingCard4 from '../../assets/landing-cards/deshi-img-4.png'
import landingCard5 from '../../assets/landing-cards/deshi-img-5.png'
import landingCard6 from '../../assets/landing-cards/deshi-img-6.png'
import './Landing.css'

const currentYear = new Date().getFullYear()
const DEMO_INVITE_CODE = '3JXN38MX'
const GRAINIENT_COLORS = ['#111d20', '#0c493d', '#31d883']
const DRIFT_ITEMS = [
  { title: 'Força', category: 'Musculação', image: landingCard2, accent: '#00d9a0' },
  { title: 'Técnica', category: 'Artes marciais', image: landingCard1, accent: '#14856c' },
  { title: 'Ritmo', category: 'Condicionamento', image: landingCard5, accent: '#42e88b' },
  { title: 'Controle', category: 'Calistenia', image: landingCard4, accent: '#00bd8b' },
  { title: 'Potência', category: 'Treino funcional', image: landingCard3, accent: '#00d9a0' },
  { title: 'Evolução', category: 'Acompanhamento', image: landingCard6, accent: '#14856c' }
]

function LandingPage() {
  const [demoCode, setDemoCode] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setDemoCode(DEMO_INVITE_CODE), 700)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div className="landing-page">
      <div className="landing-grainient-backdrop" aria-hidden="true">
        <Grainient
          colors={GRAINIENT_COLORS}
          className="landing-grainient-canvas"
          angle={145}
          speed={0.78}
          flow={0.48}
          softness={0.88}
          silk={0.12}
          grainAmount={0.035}
          grainAnimated
          interactive
          clickSwirl={false}
          intro={false}
          lightMode={false}
          dpr={1.25}
        />
      </div>

      <a className="landing-skip-link" href="#conteudo">Pular para o conteúdo</a>

      <header className="landing-header">
        <div className="landing-container landing-header-content">
          <Link className="landing-brand" to="/" aria-label="Deshi, página inicial">
            <BrandLogo className="landing-brand-logo" variant="dark" />
          </Link>

          <nav className="landing-nav" aria-label="Navegação principal">
            <a href="#profissionais">Profissionais</a>
            <a href="#alunos">Alunos</a>
            <a href="#como-funciona">Como funciona</a>
          </nav>

          <div className="landing-header-actions">
            <Link className="landing-login" to="/login">Entrar</Link>
            <Link className="landing-header-cta" to="/cadastro">Criar conta <ArrowRight aria-hidden="true" /></Link>
          </div>
        </div>
      </header>

      <main id="conteudo">
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-container landing-hero-grid">
            <div className="landing-hero-copy" data-enter>
              <h1 id="landing-title">
                <VariableProximity
                  label="Seu método. Seus alunos. Cada treino no lugar."
                  fromFontVariationSettings="'wght' 560"
                  toFontVariationSettings="'wght' 615"
                  radius={180}
                  falloff="gaussian"
                  smoothing={0.16}
                  className="landing-variable-title"
                />
              </h1>
              <p className="landing-hero-description">
                Planeje programas, organize seus alunos e acompanhe cada sessão, da primeira série ao registro do treino.
              </p>
              <div className="landing-hero-actions">
                <SlideTextButton
                  className="landing-kokonut-cta"
                  to="/cadastro"
                  text="Começar agora"
                  hoverText="Escolher meu perfil"
                />
                <Link className="landing-text-link" to="/login">Já tenho uma conta <ArrowRight aria-hidden="true" /></Link>
              </div>
              <p className="landing-audience-note">Para profissionais independentes de musculação, luta, funcional, calistenia e outras modalidades.</p>
            </div>

            <DriftWall
              items={DRIFT_ITEMS}
              className="landing-drift-wall"
              columns={3}
              tileWidth="calc(33.333cqw - 12px)"
              tileHeight={250}
              gap={12}
              radius={14}
              tilt={10}
              turn={-7}
              planeScale={0.955}
              perspective={1100}
              depth={0}
              speed={24}
              direction="up"
              variance={0.28}
              parallax={0.26}
              lift={30}
              dim={0.84}
              overlayColor="transparent"
            />
          </div>
        </section>

        <section className="landing-practice" id="profissionais" aria-labelledby="landing-practice-title">
          <BackgroundPaths className="landing-practice-paths" count={27} spread={0.52} angle={-8} speed={0.28} interactive={false}>
            {null}
          </BackgroundPaths>
          <div className="landing-container landing-practice-grid">
            <AnimatedContent className="landing-section-intro" distance={16} duration={0.7} initialOpacity={0.08}>
              <h2 id="landing-practice-title">Mais foco no aluno. Menos rotina dispersa.</h2>
              <MarkerText className="landing-practice-intro-marker">
                <p>A DESHI reúne <Mark type="underline" color="#14856c">programas e registros</Mark> em uma rotina só, você prepara cada treino, acompanha o que foi executado e sabe por onde continuar.</p>
              </MarkerText>
            </AnimatedContent>
            <AnimatedContent className="landing-benefit-grid" distance={18} duration={0.72} initialOpacity={0.06} stagger={0.12}>
              <BorderGlow className="landing-benefit landing-benefit--history" backgroundColor="#f8fbf8" borderRadius={16} glowRadius={22} edgeSensitivity={28} glowColor="151 66 54" colors={['#85d9ae', '#30b783', '#16734e']}>
                <article className="landing-benefit-content">
                  <img className="landing-benefit-image" src="/assets/landing-cards/history.png" alt="Ilustração de uma profissional organizando o histórico de treino de um aluno" />
                  <h3>A rotina de cada aluno, no mesmo lugar.</h3>
                  <MarkerText className="landing-benefit-marker">
                    <p>Retome <Mark type="underline" color="#14856c">programas, sessões e retornos</Mark> sem perder o contexto entre um treino e outro.</p>
                  </MarkerText>
                </article>
              </BorderGlow>
              <BorderGlow className="landing-benefit landing-benefit--programs" backgroundColor="#d8eddf" borderRadius={16} glowRadius={22} edgeSensitivity={28} glowColor="151 66 54" colors={['#85d9ae', '#30b783', '#16734e']}>
                <article className="landing-benefit-content">
                  <img className="landing-benefit-image" src="/assets/landing-cards/programs.png" alt="Ilustração de um programa de treino com halteres e atividades" />
                  <h3>Seu método em cada programa.</h3>
                  <MarkerText className="landing-benefit-marker">
                    <p>Organize atividades, séries, repetições e rounds <Mark type="underline" color="#14856c">conforme sua modalidade.</Mark></p>
                  </MarkerText>
                </article>
              </BorderGlow>
              <BorderGlow className="landing-benefit landing-benefit--feedback" backgroundColor="#153c30" borderRadius={16} glowRadius={22} edgeSensitivity={28} glowColor="151 66 54" colors={['#85d9ae', '#30b783', '#16734e']}>
                <article className="landing-benefit-content">
                  <img className="landing-benefit-image" src="/assets/landing-cards/feedback.png" alt="Ilustração de uma profissional acompanhando a evolução de um aluno" />
                  <h3>Saiba como seguir depois da sessão.</h3>
                  <MarkerText className="landing-benefit-marker">
                    <p>Consulte a execução e os comentários para preparar <Mark type="underline" color="#62dfad">o próximo ajuste com contexto.</Mark></p>
                  </MarkerText>
                </article>
              </BorderGlow>
            </AnimatedContent>
          </div>
        </section>

        <section className="landing-student" id="alunos" aria-labelledby="landing-student-title">
          <Grainient
            className="landing-student-grainient"
            colors={['#0d382f', '#103c32', '#164338']}
            angle={145}
            speed={0.08}
            flow={0.14}
            softness={0.96}
            silk={0.04}
            grainAmount={0.012}
            grainAnimated={false}
            interactive={false}
            clickSwirl={false}
            intro={false}
            lightMode={false}
            dpr={1.25}
          />
          <div className="landing-container landing-student-content">
            <header className="landing-student-heading">
              <p className="landing-student-eyebrow">PARA QUEM TREINA</p>
              <h2 id="landing-student-title">Seu treino continua com você.</h2>
              <p>Acompanhe cada etapa: do programa que o profissional preparou ao registro e à retomada das suas sessões.</p>
            </header>

            <ScrollStack
              className="landing-student-stack"
              useWindowScroll
              itemDistance={500}
              itemStackDistance={28}
              stackPosition="14%"
              itemScale={0.07}
              baseScale={0.85}
              dimAmount={0.28}
              blurAmount={0}
              smoothScroll
              snap={false}
            >
              <ScrollStackItem itemClassName="landing-student-card landing-student-card--program">
                <div className="landing-student-card-image"><img src="/assets/landing-cards/students-program.jpg" alt="Aluna consulta o programa de treino no celular enquanto descansa na academia" /></div>
                <div className="landing-student-card-copy"><span className="landing-student-card-step">PASSO 01 <i /> 03</span><h3>Encontre seu programa</h3><p>Os treinos que seu profissional preparou ficam organizados para você consultar e começar.</p></div>
              </ScrollStackItem>
              <ScrollStackItem itemClassName="landing-student-card landing-student-card--session">
                <div className="landing-student-card-image"><img src="/assets/landing-cards/students-session.jpg" alt="Atleta realiza avanço com halteres durante uma sessão de treino" /></div>
                <div className="landing-student-card-copy"><span className="landing-student-card-step">PASSO 02 <i /> 03</span><h3>Registre cada sessão</h3><p>Acompanhe as atividades do programa e anote sua execução enquanto treina.</p></div>
              </ScrollStackItem>
              <ScrollStackItem itemClassName="landing-student-card landing-student-card--history">
                <div className="landing-student-card-image"><img src="/assets/landing-cards/students-history.jpg" alt="Profissional e aluna revisam o progresso em um tablet após o treino" /></div>
                <div className="landing-student-card-copy"><span className="landing-student-card-step">PASSO 03 <i /> 03</span><h3>Retome de onde parou</h3><p>Volte ao histórico das sessões e consulte os retornos do seu profissional para seguir em frente.</p></div>
              </ScrollStackItem>
            </ScrollStack>
          </div>
        </section>

        <section className="landing-how" id="como-funciona" aria-labelledby="landing-how-title">
          <div className="landing-container landing-how-grid">
            <div className="landing-how-copy">
              <h2 id="landing-how-title">Do primeiro convite ao próximo ajuste.</h2>
              <p>Conecte as contas, envie o programa e consulte os registros de cada sessão para orientar a continuidade do treino.</p>
              <ol className="landing-how-steps">
                <li>
                  <span className="landing-step-index">01</span>
                  <div><h3>Conecte as contas</h3><p>Gere um código de convite e compartilhe com o aluno.</p></div>
                </li>
                <li>
                  <span className="landing-step-index">02</span>
                  <div><h3>Prepare o programa</h3><p>Monte atividades, séries, repetições ou rounds para cada aluno.</p></div>
                </li>
                <li>
                  <span className="landing-step-index">03</span>
                  <div><h3>Acompanhe a sessão</h3><p>Consulte a execução e os comentários registrados para orientar o próximo ajuste.</p></div>
                </li>
              </ol>
              <div className="landing-how-actions">
                <SlideTextButton
                  className="landing-kokonut-cta"
                  to="/cadastro"
                  text="Criar minha conta"
                  hoverText="Escolher meu perfil"
                />
              </div>
            </div>

            <aside className="landing-invite-demo" aria-label="Exemplo de código de convite preenchido automaticamente">
              <div className="landing-invite-topline">
                <span>Convite DESHI</span>
                <span className="landing-invite-state"><i /> Vínculo por código</span>
              </div>
              <div className="landing-invite-copy">
                <ClipboardCheck aria-hidden="true" />
                <div><h3>Conecte cada aluno à DESHI.</h3><p>Compartilhe o código para vincular a conta do aluno à sua.</p></div>
              </div>
              <div className="landing-code-field">
                <span className="landing-code-label">Código de convite · demonstração</span>
                <CodeSlots
                  alphanumeric
                  length={8}
                  value={demoCode}
                  onChange={setDemoCode}
                  ariaLabel="Código de convite fictício preenchido automaticamente"
                  accentColor="#00d9a0"
                  inkColor="#103d32"
                  slotColor="#e7f5ee"
                  digitColor="#103d32"
                  slotSize={30}
                  gap={4}
                  radius={10}
                  cascade={90}
                  className="landing-code-slots"
                />
                <p className={`landing-code-status${demoCode.length === 8 ? ' is-ready' : ''}`} aria-live="polite">
                  <i /> {demoCode.length === 8 ? 'Código de demonstração preenchido' : 'Preparando código de demonstração'}
                </p>
              </div>
              <div className="landing-invite-return">
                <span><Activity aria-hidden="true" /> Sessão registrada</span>
                <ArrowRight aria-hidden="true" />
                <span><ClipboardCheck aria-hidden="true" /> Próximo ajuste</span>
              </div>
            </aside>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-content">
          <Link to="/" aria-label="Deshi, página inicial"><BrandLogo className="landing-footer-logo" variant="dark" /></Link>
          <span>Organize programas. Acompanhe cada aluno.</span>
          <div><Link to="/login">Entrar</Link><span>© {currentYear} DESHI</span></div>
        </div>
      </footer>
    </div>
  )
}

export default LandingPage
