import React, { useEffect } from 'react'
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  ChevronDown,
  LifeBuoy,
  Mail,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Logo } from '@/components/Logo'
import { getSubscriptionConfig, rememberAcquisitionMarket } from '@/config/subscription'
import heroImage from '@/assets/obrigado/hero.webp'
import stepEmailImage from '@/assets/obrigado/step-email.webp'
import stepKeyImage from '@/assets/obrigado/step-key.webp'
import stepAppImage from '@/assets/obrigado/step-app.webp'
import featureMenuImage from '@/assets/obrigado/feature-menu.webp'
import featureListImage from '@/assets/obrigado/feature-list.webp'
import featureDietImage from '@/assets/obrigado/feature-diet.webp'

const REGISTER_PATH = '/register?source=hotmart'
const LOGIN_PATH = '/login'

const steps = [
  {
    image: stepEmailImage,
    title: 'Use o mesmo e-mail da compra',
    body: 'Sua assinatura fica vinculada ao e-mail informado no checkout da Hotmart. É ele que libera o seu acesso.',
  },
  {
    image: stepKeyImage,
    title: 'Crie sua conta e defina uma senha',
    body: 'Leva menos de 1 minuto. Se o seu Google usa esse mesmo e-mail, dá para entrar com um clique.',
  },
  {
    image: stepAppImage,
    title: 'Entre e comece a cozinhar',
    body: 'O sistema reconhece a compra automaticamente e o app abre com todos os recursos liberados.',
  },
]

const features = [
  {
    image: featureMenuImage,
    title: 'Cardápio da semana pronto',
    body: 'Monte a semana inteira em minutos, com receitas da estação e variedade de verdade.',
  },
  {
    image: featureListImage,
    title: 'Lista de compras automática',
    body: 'Os ingredientes do cardápio viram uma lista organizada para levar ao mercado.',
  },
  {
    image: featureDietImage,
    title: 'Sua dieta, com mais sabor',
    body: 'Envie a dieta do seu nutricionista e receba variações de preparo só com os alimentos liberados.',
  },
]

const faqs = [
  {
    question: 'Comprei com um e-mail e quero usar outro. E agora?',
    answer: 'Crie a conta com o e-mail usado na Hotmart, que é o que libera o acesso. Se precisar trocar, escreva para contato@sazonalchef.com informando os dois e-mails e o código da compra.',
  },
  {
    question: 'Não lembro qual e-mail usei na compra.',
    answer: 'Procure na sua caixa de entrada a mensagem de confirmação da Hotmart (confira também Spam e Promoções). O e-mail que recebeu essa mensagem é o da compra.',
  },
  {
    question: 'Criei a conta, mas o acesso ainda não aparece liberado.',
    answer: 'A confirmação da Hotmart costuma chegar em poucos minutos. Saia e entre novamente na conta. Se continuar bloqueado, fale com a gente pelo e-mail abaixo que resolvemos rapidinho.',
  },
  {
    question: 'Já tinha uma conta no Sazonal Chef antes de assinar.',
    answer: 'Basta fazer login normalmente. Se a conta usa o mesmo e-mail da compra, a assinatura é ativada nela automaticamente.',
  },
  {
    question: 'Onde gerencio ou cancelo minha assinatura?',
    answer: 'Pagamentos, notas e cancelamento ficam na área do cliente Hotmart, em consumer.hotmart.com, usando o mesmo e-mail da compra.',
  },
]

export const PurchaseSuccessPage: React.FC = () => {
  const navigate = useNavigate()
  const { manageSubscriptionUrl } = getSubscriptionConfig('BR')

  useEffect(() => {
    rememberAcquisitionMarket('BR')
    document.title = 'Compra confirmada | Sazonal Chef'
  }, [])

  return (
    <main className="ps-page">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="ps-hero">
        <img className="ps-hero-bg" src={heroImage} alt="" aria-hidden="true" />
        <div className="ps-hero-shade" />
        <div className="ps-shell ps-hero-inner">
          <div className="ps-hero-copy">
            <Logo size={64} style={{ filter: 'drop-shadow(0 12px 26px rgba(0,0,0,.35))' }} />
            <p className="ps-badge"><BadgeCheck size={16} /> Pagamento confirmado</p>
            <h1>Bem-vindo(a) ao <span>Sazonal Chef</span>!</h1>
            <p className="ps-lead">
              Sua assinatura foi registrada. Falta só um passo: criar seu acesso com o
              <strong> mesmo e-mail usado na compra da Hotmart</strong>.
            </p>
            <div className="ps-hero-actions">
              <button type="button" className="ps-btn-primary" onClick={() => navigate(REGISTER_PATH)}>
                Criar meu acesso agora <ArrowRight size={20} />
              </button>
              <button type="button" className="ps-btn-ghost" onClick={() => navigate(LOGIN_PATH)}>
                Já tenho conta, quero entrar
              </button>
            </div>
            <p className="ps-hero-note"><ShieldCheck size={16} /> Acesso validado pelo e-mail da compra confirmada na Hotmart.</p>
          </div>
        </div>
      </section>

      {/* ── Aviso principal ──────────────────────────────────── */}
      <div className="ps-shell">
        <aside className="ps-alert" role="note">
          <div className="ps-alert-icon"><Mail size={24} /></div>
          <div>
            <strong>O detalhe mais importante</strong>
            <p>
              O acesso é liberado pelo <b>e-mail da compra</b>. Se você criar a conta com outro e-mail,
              o app não vai reconhecer a assinatura. Na dúvida, confira o e-mail de confirmação que a
              Hotmart acabou de enviar para você.
            </p>
          </div>
        </aside>
      </div>

      {/* ── Passo a passo ────────────────────────────────────── */}
      <section className="ps-shell ps-section">
        <p className="ps-kicker">Como acessar</p>
        <h2>Seu acesso em 3 passos simples</h2>
        <ol className="ps-steps">
          {steps.map((step, index) => (
            <li key={step.title} className="ps-step">
              <span className="ps-step-number">{index + 1}</span>
              <img src={step.image} alt="" aria-hidden="true" loading="lazy" />
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
        <div className="ps-center">
          <button type="button" className="ps-btn-primary ps-btn-dark" onClick={() => navigate(REGISTER_PATH)}>
            Começar pelo passo 1 <ArrowRight size={20} />
          </button>
        </div>
      </section>

      {/* ── O que te espera ─────────────────────────────────── */}
      <section className="ps-band">
        <div className="ps-shell ps-section">
          <p className="ps-kicker ps-kicker-light">O que te espera lá dentro</p>
          <h2 className="ps-light">Menos tempo pensando no que cozinhar, mais tempo aproveitando</h2>
          <div className="ps-features">
            {features.map((feature) => (
              <article key={feature.title} className="ps-feature">
                <div className="ps-feature-media"><img src={feature.image} alt="" aria-hidden="true" loading="lazy" /></div>
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── Instalar como app ───────────────────────────────── */}
      <section className="ps-shell ps-section">
        <div className="ps-install">
          <div className="ps-install-head">
            <div className="ps-install-icon"><Smartphone size={26} /></div>
            <div>
              <p className="ps-kicker">Dica de ouro</p>
              <h2>Deixe o Sazonal Chef na tela inicial do celular</h2>
              <p className="ps-muted">Depois de entrar, adicione o atalho e abra o app como qualquer outro, sem precisar procurar o link.</p>
            </div>
          </div>
          <div className="ps-install-grid">
            <div className="ps-install-card">
              <strong>iPhone (Safari)</strong>
              <p>Toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.</p>
            </div>
            <div className="ps-install-card">
              <strong>Android (Chrome)</strong>
              <p>Toque no menu <b>⋮</b> e depois em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ─────────────────────────────────────────────── */}
      <section className="ps-shell ps-section ps-faq-section">
        <p className="ps-kicker">Dúvidas rápidas</p>
        <h2>Ficou alguma dúvida?</h2>
        <div className="ps-faq">
          {faqs.map((faq) => (
            <details key={faq.question}>
              <summary>{faq.question}<ChevronDown size={18} /></summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ── CTA final + suporte ─────────────────────────────── */}
      <section className="ps-shell ps-section">
        <div className="ps-final">
          <Sparkles className="ps-final-spark" size={28} />
          <h2>Sua cozinha mais leve começa agora</h2>
          <p>Crie seu acesso com o e-mail da compra e monte seu primeiro cardápio hoje mesmo.</p>
          <div className="ps-hero-actions ps-final-actions">
            <button type="button" className="ps-btn-primary" onClick={() => navigate(REGISTER_PATH)}>
              Criar meu acesso <ArrowRight size={20} />
            </button>
            <button type="button" className="ps-btn-ghost" onClick={() => navigate(LOGIN_PATH)}>
              Já tenho conta
            </button>
          </div>
        </div>
        <div className="ps-support">
          <p><LifeBuoy size={16} /> Precisa de ajuda? Escreva para <a href="mailto:contato@sazonalchef.com">contato@sazonalchef.com</a></p>
          <p><AlertCircle size={16} /> Gerencie pagamentos e assinatura em <a href={manageSubscriptionUrl} target="_blank" rel="noreferrer">consumer.hotmart.com</a></p>
        </div>
      </section>

      <style>{`
        .ps-page { min-height: 100vh; background: #f6f2e9; color: #173d2a; font-family: Nunito, system-ui, -apple-system, 'Segoe UI', sans-serif; overflow-x: hidden; }
        .ps-shell { width: min(100% - 32px, 1120px); margin: 0 auto; }
        .ps-section { padding: 72px 0 0; }
        .ps-kicker { margin: 0 0 10px; color: #9a6a24; font-size: 12px; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; }
        .ps-kicker-light { color: #f1d99b; }
        .ps-page h2 { margin: 0; color: #143d29; font-size: clamp(28px, 4vw, 40px); font-weight: 900; line-height: 1.12; letter-spacing: -.025em; }
        .ps-page h2.ps-light { color: #fff; max-width: 720px; }
        .ps-muted { margin: 10px 0 0; color: #5d6b62; font-size: 15px; line-height: 1.6; }
        .ps-center { display: flex; justify-content: center; margin-top: 36px; }

        .ps-hero { position: relative; overflow: hidden; background: #0c3a25; color: #fff; }
        .ps-hero-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 70% center; animation: ps-zoom 18s ease-out forwards; }
        .ps-hero-shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(8,40,25,.97) 0%, rgba(10,48,30,.9) 38%, rgba(10,48,30,.45) 68%, rgba(10,48,30,.15) 100%); }
        .ps-hero-inner { position: relative; z-index: 1; padding: 72px 0 120px; }
        .ps-hero-copy { max-width: 580px; animation: ps-rise .7s ease-out both; }
        .ps-badge { display: inline-flex; align-items: center; gap: 8px; margin: 28px 0 0; padding: 8px 14px; border: 1px solid rgba(241,217,155,.45); border-radius: 999px; background: rgba(241,217,155,.12); color: #f1d99b; font-size: 13px; font-weight: 800; letter-spacing: .04em; }
        .ps-hero h1 { margin: 18px 0 0; color: #fff; font-size: clamp(38px, 6vw, 62px); font-weight: 900; line-height: 1.03; letter-spacing: -.04em; }
        .ps-hero h1 span { background: linear-gradient(120deg, #f6e2ab, #d9b56b); -webkit-background-clip: text; background-clip: text; color: transparent; }
        .ps-lead { margin: 22px 0 0; color: rgba(255,255,255,.88); font-size: 18px; line-height: 1.7; }
        .ps-lead strong { color: #fff; }
        .ps-hero-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 32px; }
        .ps-hero-note { display: flex; align-items: center; gap: 8px; margin: 20px 0 0; color: rgba(255,255,255,.7); font-size: 13px; }
        .ps-hero-note svg { color: #f1d99b; flex: none; }

        .ps-btn-primary, .ps-btn-ghost { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 54px; padding: 0 26px; border-radius: 15px; cursor: pointer; font: inherit; font-size: 16px; font-weight: 800; transition: transform .18s ease, box-shadow .18s ease, background .18s ease; }
        .ps-btn-primary { border: 0; background: linear-gradient(135deg, #f1d99b, #d9b56b); color: #0c3a25; box-shadow: 0 14px 34px rgba(217,181,107,.35); }
        .ps-btn-primary:hover { transform: translateY(-2px); box-shadow: 0 18px 40px rgba(217,181,107,.45); }
        .ps-btn-primary svg { transition: transform .18s ease; }
        .ps-btn-primary:hover svg { transform: translateX(3px); }
        .ps-btn-dark { background: #17613f; color: #fff; box-shadow: 0 14px 34px rgba(23,97,63,.25); }
        .ps-btn-dark:hover { background: #0f5033; box-shadow: 0 18px 40px rgba(23,97,63,.3); }
        .ps-btn-ghost { border: 1px solid rgba(255,255,255,.35); background: rgba(255,255,255,.08); color: #fff; backdrop-filter: blur(6px); }
        .ps-btn-ghost:hover { background: rgba(255,255,255,.16); }

        .ps-alert { position: relative; z-index: 2; display: flex; gap: 16px; margin-top: -56px; padding: 24px 26px; border: 1px solid #ecd9a8; border-radius: 22px; background: #fffaf0; box-shadow: 0 24px 60px rgba(18,61,40,.14); }
        .ps-alert-icon { display: grid; place-items: center; flex: 0 0 52px; width: 52px; height: 52px; border-radius: 16px; background: linear-gradient(135deg, #f1d99b, #d9b56b); color: #0c3a25; }
        .ps-alert strong { font-size: 17px; color: #143d29; }
        .ps-alert p { margin: 6px 0 0; color: #4f5d54; font-size: 15px; line-height: 1.6; }
        .ps-alert b { color: #143d29; }

        .ps-steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px; margin: 36px 0 0; padding: 0; list-style: none; counter-reset: none; }
        .ps-step { position: relative; padding: 28px 26px 30px; border: 1px solid #e3e9e1; border-radius: 24px; background: #fff; box-shadow: 0 12px 40px rgba(18,61,40,.07); transition: transform .2s ease, box-shadow .2s ease; }
        .ps-step:hover { transform: translateY(-4px); box-shadow: 0 20px 50px rgba(18,61,40,.12); }
        .ps-step-number { position: absolute; top: 20px; right: 22px; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 999px; background: #0c3a25; color: #f1d99b; font-size: 15px; font-weight: 900; }
        .ps-step img { display: block; width: 104px; height: 104px; border-radius: 22px; object-fit: cover; }
        .ps-step h3 { margin: 18px 0 0; color: #143d29; font-size: 19px; font-weight: 900; line-height: 1.25; }
        .ps-step p { margin: 8px 0 0; color: #5d6b62; font-size: 15px; line-height: 1.6; }

        .ps-band { margin-top: 80px; padding-bottom: 80px; background: radial-gradient(circle at 85% 0%, rgba(217,181,107,.22), transparent 26rem), linear-gradient(160deg, #0c3a25, #125235 60%, #17613f); }
        .ps-band .ps-section { padding-top: 76px; }
        .ps-features { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px; margin-top: 40px; }
        .ps-feature { padding: 18px 18px 26px; border: 1px solid rgba(255,255,255,.14); border-radius: 24px; background: rgba(255,255,255,.07); backdrop-filter: blur(8px); }
        .ps-feature-media { overflow: hidden; border-radius: 18px; background: #f4f0e7; aspect-ratio: 4 / 3; }
        .ps-feature-media img { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform .5s ease; }
        .ps-feature:hover .ps-feature-media img { transform: scale(1.05); }
        .ps-feature h3 { margin: 20px 6px 0; color: #fff; font-size: 19px; font-weight: 900; }
        .ps-feature p { margin: 8px 6px 0; color: rgba(255,255,255,.78); font-size: 15px; line-height: 1.6; }

        .ps-install { padding: 34px; border: 1px solid #e3e9e1; border-radius: 28px; background: #fff; box-shadow: 0 12px 40px rgba(18,61,40,.07); }
        .ps-install-head { display: flex; gap: 18px; align-items: flex-start; }
        .ps-install-icon { display: grid; place-items: center; flex: 0 0 56px; width: 56px; height: 56px; border-radius: 18px; background: #e8f2eb; color: #17613f; }
        .ps-install h2 { font-size: clamp(24px, 3vw, 30px); }
        .ps-install-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-top: 26px; }
        .ps-install-card { padding: 20px 22px; border-radius: 18px; background: #f6f2e9; }
        .ps-install-card strong { color: #143d29; font-size: 15px; }
        .ps-install-card p { margin: 6px 0 0; color: #5d6b62; font-size: 14px; line-height: 1.6; }
        .ps-install-card b { color: #143d29; }

        .ps-faq { display: grid; gap: 12px; margin-top: 30px; }
        .ps-faq details { border: 1px solid #e3e9e1; border-radius: 18px; background: #fff; transition: box-shadow .2s ease; }
        .ps-faq details[open] { box-shadow: 0 12px 34px rgba(18,61,40,.08); }
        .ps-faq summary { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px 22px; color: #143d29; cursor: pointer; font-size: 16px; font-weight: 800; list-style: none; }
        .ps-faq summary::-webkit-details-marker { display: none; }
        .ps-faq summary svg { flex: none; color: #9a6a24; transition: transform .2s ease; }
        .ps-faq details[open] summary svg { transform: rotate(180deg); }
        .ps-faq details p { margin: 0; padding: 0 22px 20px; color: #5d6b62; font-size: 15px; line-height: 1.65; }

        .ps-final { position: relative; overflow: hidden; padding: 56px 32px; border-radius: 30px; background: radial-gradient(circle at 15% 0%, rgba(217,181,107,.3), transparent 22rem), linear-gradient(150deg, #0c3a25, #17613f); color: #fff; text-align: center; }
        .ps-final-spark { color: #f1d99b; }
        .ps-final h2 { margin-top: 12px; color: #fff; }
        .ps-final p { max-width: 520px; margin: 14px auto 0; color: rgba(255,255,255,.82); font-size: 17px; line-height: 1.65; }
        .ps-final-actions { justify-content: center; }
        .ps-support { display: grid; gap: 8px; padding: 30px 0 56px; color: #69756d; font-size: 14px; text-align: center; }
        .ps-support p { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px; margin: 0; }
        .ps-support a { color: #17613f; font-weight: 800; text-underline-offset: 2px; }

        @keyframes ps-rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
        @keyframes ps-zoom { from { transform: scale(1.08); } to { transform: scale(1); } }
        @media (prefers-reduced-motion: reduce) { .ps-hero-bg, .ps-hero-copy { animation: none; } }

        @media (max-width: 900px) {
          .ps-steps, .ps-features { grid-template-columns: 1fr; }
          .ps-step { display: grid; grid-template-columns: 84px 1fr; column-gap: 18px; align-items: start; }
          .ps-step img { grid-row: span 2; width: 84px; height: 84px; }
          .ps-step h3 { margin-top: 4px; padding-right: 36px; }
          .ps-feature { display: grid; grid-template-columns: 120px 1fr; column-gap: 16px; align-items: center; }
          .ps-feature-media { grid-row: span 2; aspect-ratio: 1; }
          .ps-feature h3 { margin-top: 0; }
        }
        @media (max-width: 640px) {
          .ps-section { padding-top: 56px; }
          .ps-hero-inner { padding: 44px 0 96px; }
          .ps-hero-shade { background: linear-gradient(180deg, rgba(8,40,25,.82) 0%, rgba(10,48,30,.92) 55%, rgba(8,40,25,.98) 100%); }
          .ps-lead { font-size: 16px; }
          .ps-hero-actions { flex-direction: column; }
          .ps-btn-primary, .ps-btn-ghost { width: 100%; }
          .ps-alert { flex-direction: column; padding: 22px; }
          .ps-install { padding: 24px 20px; }
          .ps-install-head { flex-direction: column; }
          .ps-install-grid { grid-template-columns: 1fr; }
          .ps-feature { grid-template-columns: 88px 1fr; }
          .ps-final { padding: 44px 22px; }
        }
      `}</style>
    </main>
  )
}

export default PurchaseSuccessPage
