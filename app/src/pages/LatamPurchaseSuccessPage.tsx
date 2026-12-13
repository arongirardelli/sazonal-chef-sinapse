import React, { useEffect } from 'react'
import { Check, ChevronRight, LockKeyhole, MailCheck, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Logo } from '@/components/Logo'
import { rememberAcquisitionMarket } from '@/config/subscription'

const steps = [
  { icon: MailCheck, title: 'Usa el mismo correo de la compra', body: 'Tu suscripción está vinculada al correo que informaste en el checkout de Hotmart.' },
  { icon: LockKeyhole, title: 'Crea tu cuenta y define una contraseña', body: 'Elige una contraseña segura. Si ya tienes una cuenta, solo inicia sesión.' },
  { icon: Check, title: 'Entra a Sazonal Chef', body: 'Después de confirmar tu correo, el sistema reconocerá tu compra automáticamente.' },
]

export const LatamPurchaseSuccessPage: React.FC = () => {
  const navigate = useNavigate()

  useEffect(() => {
    rememberAcquisitionMarket('LATAM')
    document.title = 'Compra confirmada | Sazonal Chef'
  }, [])

  return (
    <main className="latam-success-page">
      <div className="latam-success-card">
        <section className="latam-success-hero">
          <div className="latam-success-glow" />
          <div className="latam-success-hero-content">
            <Logo size={76} style={{ filter: 'drop-shadow(0 12px 26px rgba(0,0,0,.28))' }} />
            <p className="latam-success-kicker latam-success-kicker-light">Pago recibido</p>
            <h1>¡Bienvenido a Sazonal Chef!</h1>
            <p className="latam-success-lead">Tu compra fue registrada. Ahora crea tu acceso con el mismo correo utilizado en Hotmart.</p>
            <div className="latam-success-security">
              <ShieldCheck size={24} />
              <div>
                <strong>Acceso protegido</strong>
                <p>La página no libera una cuenta por sí sola. El sistema valida el correo y la compra confirmada por Hotmart.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="latam-success-content">
          <p className="latam-success-kicker">Próximos pasos</p>
          <h2>Activa tu acceso en pocos minutos</h2>
          <ol className="latam-success-steps">
            {steps.map(({ icon: Icon, title, body }, index) => (
              <li key={title}>
                <div className="latam-success-step-icon"><Icon size={21} /></div>
                <div>
                  <strong><span>{index + 1}.</span> {title}</strong>
                  <p>{body}</p>
                </div>
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => navigate('/es/register?source=hotmart')} className="latam-success-primary">
            Crear mi acceso <ChevronRight size={20} />
          </button>
          <button type="button" onClick={() => navigate('/es/login')} className="latam-success-secondary">
            Ya tengo una cuenta — iniciar sesión
          </button>
          <p className="latam-success-support">
            ¿Necesitas ayuda? Escríbenos a{' '}<a href="mailto:contato@sazonalchef.com">contato@sazonalchef.com</a>
          </p>
        </section>
      </div>

      <style>{`
        .latam-success-page { min-height: 100vh; padding: 48px 24px; background: radial-gradient(circle at 12% 6%, rgba(217,181,107,.23), transparent 28rem), #f4f0e7; color: #173d2a; font-family: Nunito, system-ui, -apple-system, 'Segoe UI', sans-serif; }
        .latam-success-card { display: grid; width: min(100%, 1040px); margin: 0 auto; overflow: hidden; border: 1px solid #d9e3d8; border-radius: 28px; background: #fff; box-shadow: 0 24px 80px rgba(18,61,40,.14); }
        .latam-success-hero { position: relative; overflow: hidden; padding: 48px 40px; background: linear-gradient(145deg, #0c3a25, #125235 58%, #1d6946); color: #fff; }
        .latam-success-glow { position: absolute; width: 270px; height: 270px; top: -120px; right: -90px; border-radius: 999px; background: rgba(216,181,107,.18); filter: blur(22px); }
        .latam-success-hero-content { position: relative; z-index: 1; }
        .latam-success-kicker { margin: 0 0 10px; color: #9a6a24; font-size: 12px; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; }
        .latam-success-kicker-light { margin-top: 28px; color: #f1d99b; }
        .latam-success-hero h1 { margin: 0; color: #fff; font-size: clamp(36px, 5vw, 50px); font-weight: 900; line-height: 1.06; letter-spacing: -.035em; }
        .latam-success-lead { max-width: 470px; margin: 20px 0 0; color: rgba(255,255,255,.86); font-size: 17px; line-height: 1.7; }
        .latam-success-security { display: flex; gap: 13px; margin-top: 30px; padding: 18px; border: 1px solid rgba(255,255,255,.16); border-radius: 17px; background: rgba(255,255,255,.1); backdrop-filter: blur(8px); }
        .latam-success-security > svg { flex: none; color: #f1d99b; }
        .latam-success-security strong { color: #fff; }
        .latam-success-security p { margin: 5px 0 0; color: rgba(255,255,255,.76); font-size: 14px; line-height: 1.55; }
        .latam-success-content { padding: 48px 40px; }
        .latam-success-content h2 { margin: 0; color: #143d29; font-size: clamp(28px, 4vw, 36px); font-weight: 900; line-height: 1.12; letter-spacing: -.025em; }
        .latam-success-steps { display: grid; gap: 22px; margin: 30px 0 0; padding: 0; list-style: none; }
        .latam-success-steps li { display: flex; gap: 15px; }
        .latam-success-step-icon { display: grid; place-items: center; flex: 0 0 44px; width: 44px; height: 44px; border-radius: 15px; background: #e8f2eb; color: #1c6745; }
        .latam-success-steps strong { color: #173d2a; font-size: 15px; }
        .latam-success-steps strong span { color: #a7792f; }
        .latam-success-steps p { margin: 5px 0 0; color: #5d6b62; font-size: 14px; line-height: 1.55; }
        .latam-success-primary, .latam-success-secondary { display: flex; align-items: center; justify-content: center; width: 100%; border-radius: 15px; cursor: pointer; font-weight: 800; transition: transform .18s ease, background .18s ease, box-shadow .18s ease; }
        .latam-success-primary { gap: 8px; margin-top: 34px; padding: 16px 24px; border: 0; background: #17613f; color: #fff; font-size: 16px; box-shadow: 0 12px 30px rgba(23,97,63,.24); }
        .latam-success-primary:hover { transform: translateY(-2px); background: #0f5033; }
        .latam-success-secondary { margin-top: 12px; padding: 14px 24px; border: 1px solid #cfdad1; background: #fff; color: #17613f; font-size: 14px; }
        .latam-success-secondary:hover { background: #f5faf6; }
        .latam-success-support { margin: 22px 0 0; color: #69756d; text-align: center; font-size: 12px; line-height: 1.55; }
        .latam-success-support a { color: #17613f; font-weight: 800; text-underline-offset: 2px; }
        @media (min-width: 900px) { .latam-success-card { grid-template-columns: minmax(0, .92fr) minmax(0, 1.08fr); } }
        @media (max-width: 640px) { .latam-success-page { padding: 18px 12px; } .latam-success-card { border-radius: 22px; } .latam-success-hero, .latam-success-content { padding: 34px 24px; } }
      `}</style>
    </main>
  )
}

export default LatamPurchaseSuccessPage
