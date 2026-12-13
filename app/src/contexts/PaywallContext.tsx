import React, { createContext, useContext, useState, ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getSubscriptionConfig } from '@/config/subscription';

const PaywallModal = React.lazy(() =>
  import('@/components/PaywallModal').then((module) => ({ default: module.PaywallModal })),
);

interface PaywallContextType {
  showPaywall: (title?: string, description?: string) => void;
  hidePaywall: () => void;
}

const PaywallContext = createContext<PaywallContextType | undefined>(undefined);

export const usePaywall = () => {
  const context = useContext(PaywallContext);
  if (context === undefined) {
    throw new Error('usePaywall must be used within a PaywallProvider');
  }
  return context;
};

interface PaywallProviderProps {
  children: ReactNode;
}

export const PaywallProvider: React.FC<PaywallProviderProps> = ({ children }) => {
  const { billingMarket } = useAuth();
  const billingConfig = getSubscriptionConfig(billingMarket);
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [title, setTitle] = useState<string | undefined>(undefined);
  const [description, setDescription] = useState<string | undefined>(undefined);

  const showPaywall = (newTitle?: string, newDescription?: string) => {
    if (!billingConfig.showInAppPaywall) return;
    setTitle(newTitle);
    setDescription(newDescription);
    setHasOpened(true);
    setIsOpen(true);
  };

  const hidePaywall = () => {
    setIsOpen(false);
  };

  return (
    <PaywallContext.Provider value={{ showPaywall, hidePaywall }}>
      {children}
      {billingConfig.showInAppPaywall && hasOpened && (
        <React.Suspense fallback={null}>
          <PaywallModal
            isOpen={isOpen}
            onClose={hidePaywall}
            title={title}
            description={description}
          />
        </React.Suspense>
      )}
    </PaywallContext.Provider>
  );
};
