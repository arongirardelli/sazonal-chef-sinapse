import React from 'react'
import {
  ArrowRight, BookOpen, Calculator, CalendarDays, Check, ChevronDown, CreditCard,
  FileText, Lock, ShieldCheck, ShoppingBasket, SlidersHorizontal, Sparkles, Star, Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { formatSubscriptionPrice } from '@/config/subscription'
import type { SubscriptionMarketConfig } from '@/config/subscription'
import { DISHES, GUARANTEE_STEPS, GUARANTEE_STEPS_NO_TRIAL, PAYMENT_METHODS, SUB_FAQ, SUB_FAQ_NO_TRIAL_FIRST, SUB_IMG, UNLOCKS } from './brOffer'
import './subscription.css'

/** Ícones 3D gerados para a marca; enquanto um arquivo não existir, cai no ícone de linha. */
const UNLOCK_ICONS: Record<string, { icon: LucideIcon; img?: string }> = {
  diet: { icon: FileText, img: `${SUB_IMG}/icones/dieta.webp` },
  recipes: { icon: BookOpen, img: `${SUB_IMG}/icones/receita.webp` },
  menu: { icon: CalendarDays, img: `${SUB_IMG}/icones/cardapio.webp` },
  list: { icon: ShoppingBasket, img: `${SUB_IMG}/icones/lista.webp` },
  filters: { icon: SlidersHorizontal, img: `${SUB_IMG}/icones/filtros.webp` },
  calc: { icon: Calculator, img: `${SUB_IMG}/icones/calorias.webp` },
}

function IconTile({ k }: { k: string }) {
  const { icon: Icon, img } = UNLOCK_ICONS[k]
  const [failed, setFailed] = React.useState(!img)
  return (
    <span className={`sb-tile${failed ? '' : ' sb-tile--img'}`}>
      {failed
        ? <Icon size={20} aria-hidden="true" />
        : <img src={img} alt="" width={96} height={96} loading="lazy" decoding="async" onError={() => setFailed(true)} />}
    </span>
  )
}

export function DishStrip() {
  const row = [...DISHES, ...DISHES]
  return (
    <div className="sb-dishes" aria-hidden="true">
      <div className="sb-dishes__track">
        {row.map((d, i) => <img key={i} src={`${SUB_IMG}/pratos/${d}.webp`} alt="" width={360} height={270} loading="lazy" decoding="async" />)}
      </div>
    </div>
  )
}

export function UnlockGrid({ limit }: { limit?: number }) {
  const items = limit ? UNLOCKS.slice(0, limit) : UNLOCKS
  return (
    <ul className="sb-unlocks">
      {items.map((u) => (
        <li key={u.key}>
          <IconTile k={u.key} />
          <div><strong>{u.title}</strong><span>{u.text}</span></div>
        </li>
      ))}
    </ul>
  )
}

export function PaymentMethods({ light }: { light?: boolean }) {
  const icons = [CreditCard, null, FileText, Wallet]
  return (
    <div className={`sb-pay${light ? ' sb-pay--light' : ''}`}>
      <p><ShieldCheck size={15} aria-hidden="true" /> Pagamento seguro processado pela Hotmart</p>
      <ul>
        {PAYMENT_METHODS.map((m, i) => {
          const Icon = icons[i]
          return <li key={m}>{Icon ? <Icon size={14} aria-hidden="true" /> : <span className="sb-pay__pix" aria-hidden="true">◆</span>} {m}</li>
        })}
      </ul>
    </div>
  )
}

type PlanCardsProps = {
  config: SubscriptionMarketConfig
  canUseFreeTrial: boolean
  onAnnual: () => void
  onMonthly: () => void
  /** Benefícios extras do anual (os da página de assinatura incluem o bônus da consultoria). */
  annualExtras?: string[]
  annualNotes?: React.ReactNode
  compact?: boolean
}

export function PlanCards({ config, canUseFreeTrial, onAnnual, onMonthly, annualExtras, annualNotes, compact }: PlanCardsProps) {
  const fmt = (v: number) => formatSubscriptionPrice(v, config.currency, 'pt-BR')
  const annual = config.annualPrice ?? 299
  const annualMonthly = config.annualMonthlyPrice ?? annual / 12
  const saving = config.monthlyPrice * 12 - annual
  const perDay = (annual / 365).toFixed(2).replace('.', ',')
  const extras = annualExtras ?? ['Preço de fundador enquanto a assinatura estiver ativa', 'Acesso antecipado a novos recursos']

  return (
    <div className={`sb-plans${compact ? ' sb-plans--compact' : ''}`}>
      <article className="sb-plan sb-plan--annual">
        <span className="sb-plan__border" aria-hidden="true" />
        <div className="sb-plan__ribbon"><Star size={12} fill="currentColor" aria-hidden="true" /> Melhor custo · economize {Math.round((1 - annualMonthly / config.monthlyPrice) * 100)}%</div>
        <div className="sb-plan__inner">
          <div className="sb-plan__head">
            <h3>Plano anual</h3>
            <span className="sb-plan__save"><Sparkles size={12} aria-hidden="true" /> {fmt(saving)} a menos por ano</span>
          </div>
          <p className="sb-plan__price">{fmt(annualMonthly)}<span>/mês</span></p>
          <p className="sb-plan__detail">{fmt(annual)} por ano · <strong>R$ {perDay} por dia</strong></p>
          {!compact && (
            <ul>
              <li><Check size={15} aria-hidden="true" /> Todo o app: dieta, cardápio, lista e +800 receitas</li>
              {extras.map((e) => <li key={e}><Check size={15} aria-hidden="true" /> {e}</li>)}
            </ul>
          )}
          {annualNotes}
          <button type="button" className="sb-btn sb-btn--primary sb-btn--pulse" onClick={onAnnual}>
            <span>{canUseFreeTrial ? 'Começar 7 dias grátis no anual' : 'Assinar o plano anual'}</span>
            <ArrowRight size={18} aria-hidden="true" />
          </button>
          <p className="sb-plan__secure"><Lock size={12} aria-hidden="true" /> {canUseFreeTrial ? '7 dias grátis para elegíveis · garantia de 7 dias' : 'Acesso na hora · até 10x no cartão · garantia de 7 dias'}</p>
        </div>
      </article>

      <article className="sb-plan sb-plan--monthly">
        <div className="sb-plan__inner">
          <div className="sb-plan__head">
            <h3>Plano mensal</h3>
            <span className="sb-plan__tag">Sem fidelidade</span>
          </div>
          <p className="sb-plan__price">{fmt(config.monthlyPrice)}<span>/mês</span></p>
          <p className="sb-plan__detail">Todo o app, cancele quando quiser</p>
          <button type="button" className="sb-btn sb-btn--outline" onClick={onMonthly}>
            <span>{canUseFreeTrial ? 'Começar 7 dias grátis no mensal' : 'Assinar o plano mensal'}</span>
          </button>
        </div>
      </article>
    </div>
  )
}

/** `trial`: mostra os 7 dias grátis + 7 de garantia (selo de 15). Sem ele, só a garantia de 7 dias. */
export function GuaranteeBlock({ compact, trial = true }: { compact?: boolean; trial?: boolean }) {
  const size = compact ? 260 : 520
  const steps = trial ? GUARANTEE_STEPS : GUARANTEE_STEPS_NO_TRIAL
  return (
    <section className={`sb-guarantee${compact ? ' sb-guarantee--compact' : ''}`} aria-labelledby="sb-guarantee-title">
      <img
        className="sb-guarantee__seal"
        src={`${SUB_IMG}/selo-garantia-${trial ? 15 : 7}-dias-${size}.webp`}
        alt={`Selo de garantia total de ${trial ? 15 : 7} dias, risco zero`}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
      />
      <div>
        <p className="sb-kicker">Risco zero</p>
        <h2 id="sb-guarantee-title">{trial ? 'Até 15 dias para decidir' : 'Garantia de 7 dias'}</h2>
        {compact ? (
          <p className="sb-guarantee__text">
            {trial
              ? '7 dias grátis no checkout para assinaturas elegíveis e, depois da primeira cobrança, mais 7 dias para pedir 100% de volta.'
              : 'Assinou e não gostou? Peça o reembolso em até 7 dias depois da cobrança e a Hotmart devolve 100% do valor.'}
          </p>
        ) : (
          <ol className="sb-steps">
            {steps.map((s, i) => (
              <li key={s.title}>
                <b>{i + 1}</b>
                <div><small>{s.when}</small><strong>{s.title}</strong><span>{s.text}</span></div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}

export function SubFaq({ trial = true }: { trial?: boolean }) {
  const [open, setOpen] = React.useState(0)
  const items = trial ? SUB_FAQ : [SUB_FAQ_NO_TRIAL_FIRST, ...SUB_FAQ.slice(1)]
  return (
    <div className="sb-faq">
      {items.map((f, i) => (
        <div key={f.q} className={`sb-faq__item${open === i ? ' is-open' : ''}`}>
          <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
            <span>{f.q}</span><ChevronDown size={18} aria-hidden="true" />
          </button>
          <div className="sb-faq__answer"><p>{f.a}</p></div>
        </div>
      ))}
    </div>
  )
}
