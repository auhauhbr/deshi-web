import { useRef } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { MotionPathPlugin } from 'gsap/MotionPathPlugin'
import BrandLogo from '../../components/BrandLogo.jsx'
import AnimatedContent from '../../components/AnimatedContent.jsx'
import BorderGlow from '../../components/BorderGlow.jsx'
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

gsap.registerPlugin(useGSAP, ScrollTrigger, MotionPathPlugin)

const currentYear = new Date().getFullYear()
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
  const journeyRef = useRef(null)

  useGSAP(() => {
    const motion = gsap.matchMedia()
    motion.add({
      desktop: '(min-width: 760px) and (prefers-reduced-motion: no-preference)',
      mobile: '(max-width: 759px) and (prefers-reduced-motion: no-preference)'
    }, (context) => {
      const isMobile = context.conditions.mobile
      const path = journeyRef.current?.querySelector(isMobile ? '.landing-journey-route--mobile .landing-journey-track' : '.landing-journey-route--desktop .landing-journey-track')
      const walker = journeyRef.current?.querySelector('.landing-journey-walker')
      const progress = journeyRef.current?.querySelector(isMobile ? '.landing-journey-progress--mobile' : '.landing-journey-progress--desktop')
      if (!path || !walker || !progress) return

      const pathLength = path.getTotalLength()
      gsap.set(progress, { strokeDasharray: pathLength, strokeDashoffset: pathLength })
      gsap.set(walker, { motionPath: { path, align: path, alignOrigin: [0.5, 0.5], start: 0, end: 0 } })
      gsap.to(walker, {
        motionPath: { path, align: path, alignOrigin: [0.5, 0.5], start: 0, end: 1 },
        ease: 'none',
        scrollTrigger: {
          trigger: journeyRef.current,
          start: 'top 72%',
          end: 'bottom 55%',
          scrub: 0.6
        }
      })
      gsap.to(progress, {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: journeyRef.current,
          start: 'top 72%',
          end: 'bottom 55%',
          scrub: 0.6
        }
      })
    })

    return () => motion.revert()
  }, { scope: journeyRef })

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
          <div className="landing-container landing-how-content">
            <header className="landing-how-heading">
              <span className="landing-how-eyebrow">Como funciona</span>
              <h2 id="landing-how-title">Do plano à próxima sessão.</h2>
              <p>Três passos conectam o trabalho do profissional à evolução de cada aluno.</p>
            </header>

            <div className="landing-journey" ref={journeyRef}>
              <svg className="landing-journey-route landing-journey-route--desktop" viewBox="0 0 1000 180" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                <path className="landing-journey-track" d="M 166 112 C 255 112 300 48 500 48 S 745 112 834 112" />
                <path className="landing-journey-progress landing-journey-progress--desktop" d="M 166 112 C 255 112 300 48 500 48 S 745 112 834 112" />
                <g className="landing-journey-walker" transform="translate(166 112)">
                  <circle className="landing-journey-walker-shadow" cx="0" cy="0" r="20" />
                  <g className="landing-journey-shoe" transform="rotate(-32)">
                    <path className="landing-journey-shoe-sole" d="M-14 6 Q-13 3 -10 2 L-6 1 L-2 -5 Q0 -8 3 -6 L8 -1 L12 2 Q14 4 14 8 L13 10 Q12 12 9 12 L-10 12 Q-15 11 -14 6 Z" />
                    <path className="landing-journey-shoe-upper" d="M-10 3 L-6 2 L-2 -4 Q0 -6 2 -4 L7 1 L10 3 L10 7 L-11 7 Q-12 5 -10 3 Z" />
                    <path className="landing-journey-shoe-detail" d="M-4 1 L0 3 M-6 3 L-1 5 M0 -2 L4 1 M-10 8 L9 8" />
                  </g>
                </g>
                <circle className="landing-journey-stop" cx="166" cy="112" r="6" />
                <circle className="landing-journey-stop" cx="500" cy="48" r="6" />
                <circle className="landing-journey-stop" cx="834" cy="112" r="6" />
              </svg>
              <svg className="landing-journey-route landing-journey-route--mobile" viewBox="0 0 100 600" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                <path className="landing-journey-track" d="M 35 48 C 70 80 28 120 35 150 S 68 245 35 300 S 10 400 35 450 S 60 520 35 552" />
                <path className="landing-journey-progress landing-journey-progress--mobile" d="M 35 48 C 70 80 28 120 35 150 S 68 245 35 300 S 10 400 35 450 S 60 520 35 552" />
                <g className="landing-journey-walker" transform="translate(35 48)">
                  <circle className="landing-journey-walker-shadow" cx="0" cy="0" r="15" />
                  <g className="landing-journey-shoe" transform="rotate(-32) scale(.72)">
                    <path className="landing-journey-shoe-sole" d="M-14 6 Q-13 3 -10 2 L-6 1 L-2 -5 Q0 -8 3 -6 L8 -1 L12 2 Q14 4 14 8 L13 10 Q12 12 9 12 L-10 12 Q-15 11 -14 6 Z" />
                    <path className="landing-journey-shoe-upper" d="M-10 3 L-6 2 L-2 -4 Q0 -6 2 -4 L7 1 L10 3 L10 7 L-11 7 Q-12 5 -10 3 Z" />
                    <path className="landing-journey-shoe-detail" d="M-4 1 L0 3 M-6 3 L-1 5 M0 -2 L4 1 M-10 8 L9 8" />
                  </g>
                </g>
                <circle className="landing-journey-stop" cx="35" cy="48" r="5" />
                <circle className="landing-journey-stop" cx="35" cy="300" r="5" />
                <circle className="landing-journey-stop" cx="35" cy="552" r="5" />
              </svg>
              <ol className="landing-journey-steps" aria-label="Três passos da jornada DESHI">
                <li><span className="landing-step-index">01</span><span className="landing-step-caption">A conexão</span><h3>Comece em conjunto</h3><p>Profissional e aluno se conectam para manter o acompanhamento no mesmo lugar.</p></li>
                <li><span className="landing-step-index">02</span><span className="landing-step-caption">O plano</span><h3>Prepare o programa</h3><p>O profissional organiza atividades, séries, repetições ou rounds para cada aluno.</p></li>
                <li><span className="landing-step-index">03</span><span className="landing-step-caption">A continuidade</span><h3>Registre e avance</h3><p>O aluno registra a sessão; o profissional consulta e orienta o próximo ajuste.</p></li>
              </ol>
            </div>

            <div className="landing-how-actions">
              <SlideTextButton className="landing-kokonut-cta" to="/cadastro" text="Criar minha conta" hoverText="Escolher meu perfil" />
            </div>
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
