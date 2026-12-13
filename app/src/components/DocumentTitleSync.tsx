import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

// Páginas que definem o próprio document.title incondicionalmente
// (RegisterPage cobre seu próprio caso padrão também — ver comentário lá;
// LatamPurchaseSuccessPage e PurchaseSuccessPage sempre definem um título
// fixo de confirmação).
// Não dá pra confiar em ordem de efeitos entre este componente e o da
// página pra decidir quem escreve por último (o re-render extra que
// `useTranslation` dispara após o mount pode rodar depois do efeito da
// página e sobrescrever o título dela) — por isso o caminho seguro é este
// componente nunca mexer nessas rotas.
const SELF_MANAGED_PATHS = ['/register', '/gracias', '/obrigado'];

const DocumentTitleSync = () => {
  const { pathname } = useLocation();
  const { t, i18n } = useTranslation();

  useEffect(() => {
    document.documentElement.lang = i18n.language.startsWith('es') ? 'es' : 'pt-BR';

    const canonicalPathname = pathname.replace(/^\/es(?=\/|$)/i, '') || '/';
    if (SELF_MANAGED_PATHS.includes(canonicalPathname)) return;

    document.title = t('common.appTitle');
  }, [pathname, t, i18n.language]);

  return null;
};

export default DocumentTitleSync;
