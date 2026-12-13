import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getCheckoutUrl, getSubscriptionConfig } from '@/config/subscription';
import { pushToDataLayer } from '@/utils/analytics';
import { DishStrip, GuaranteeBlock, PaymentMethods, PlanCards, UnlockGrid } from '@/components/subscription/SubscriptionOffer';

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
}

export const PaywallModal: React.FC<PaywallModalProps> = ({
  isOpen,
  onClose,
  title = 'Continue com o Sazonal Chef',
  description = 'Assine para continuar com o cardápio da semana, a lista de compras e as receitas feitas com a sua dieta.',
}) => {
  const { user, billingMarket, referralAffiliateCode } = useAuth();
  const config = getSubscriptionConfig(billingMarket);

  React.useEffect(() => {
    if (isOpen) {
      pushToDataLayer({ event: 'paywall_visto', source: 'paywall_modal' });
    }
  }, [isOpen]);

  // O modal só aparece depois do período grátis: checkout sem novo teste.
  const handleCheckout = (plan: 'anual' | 'mensal', value: number) => {
    const urlBase = getCheckoutUrl(config, plan === 'anual' ? 'annual' : 'monthly', { withTrial: false, affiliateCode: referralAffiliateCode });
    if (!urlBase) return;
    pushToDataLayer({ event: 'checkout_iniciado', content_name: `app_sazonal_chef_${plan}`, value, currency: config.currency, source: 'paywall_modal' });
    const url = new URL(urlBase);
    if (user?.email) url.searchParams.set('email', user.email);
    window.location.href = url.toString();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="sb-modal">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="sb-modal__backdrop"
          />

          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
            className="sb-root sb-modal__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="paywall-modal-title"
          >
            <button
              onClick={onClose}
              aria-label="Fechar"
              className="sb-modal__close"
            >
              <X size={18} />
            </button>

            <div className="sb-modal__hero">
              <p className="sb-modal__kicker">Seu período grátis terminou</p>
              <h2 id="paywall-modal-title">{title}</h2>
              <p className="sb-modal__lead">{description}</p>
              <DishStrip />
            </div>

            <div className="sb-modal__body">
              <UnlockGrid limit={4} />
              <PlanCards
                compact
                config={config}
                canUseFreeTrial={false}
                onAnnual={() => handleCheckout('anual', config.annualPrice ?? 299)}
                onMonthly={() => handleCheckout('mensal', config.monthlyPrice)}
              />
              <GuaranteeBlock compact trial={false} />
              <PaymentMethods />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
