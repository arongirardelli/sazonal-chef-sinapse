import React from 'react';
import { useTranslation } from 'react-i18next';
import { Leaf, ShieldCheck, Dumbbell, Utensils } from 'lucide-react';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';

const DIET_LABEL_KEYS: Record<string, string> = {
  'Vegano': 'vegano', 'Vegetariano': 'vegetariano', 'Sem Glúten': 'semGluten', 'Sem Lactose': 'semLactose', 'Low Carb': 'lowCarb', 'Proteico': 'proteico', 'Tradicional': 'tradicional',
};

interface DietTagProps {
  diet: string | null | undefined;
  showFallback?: boolean;
  className?: string;
}

export const DietTag: React.FC<DietTagProps> = ({
  diet,
  showFallback = true,
  className = ''
}) => {
  const { fontSizes } = useAppPreferences();
  const { t } = useTranslation();

  // Se não há dieta e não deve mostrar fallback, não renderiza nada
  if (!diet && !showFallback) return null;

  // Determina o valor bruto (pt-BR, usado para estilo/comparação) e o texto exibido
  const rawValue = diet || 'Tradicional';
  const displayText = DIET_LABEL_KEYS[rawValue] ? t(`categories.diets.${DIET_LABEL_KEYS[rawValue]}`) : rawValue;
  
  // Função auxiliar para mapear dietas para cores CSS
  const getTagStyle = (dietType: string) => {
    const normalizedDiet = dietType.toLowerCase().trim();
    
    // Família Verde: Vegano e Vegetariano
    if (normalizedDiet === 'vegano' || normalizedDiet === 'vegetariano') {
      return { bg: '#E4F1E5', color: '#235B35', Icon: Leaf };
    }
    
    // Família Azul: Restrições (Sem Glúten e Sem Lactose)
    if (normalizedDiet === 'sem glúten' || normalizedDiet === 'sem lactose') {
      return { bg: '#E9F0E9', color: '#355E45', Icon: ShieldCheck };
    }
    
    // Família Amarela: Foco Nutricional (Proteico e Low Carb)
    if (normalizedDiet === 'proteico' || normalizedDiet === 'low carb') {
      return { bg: '#F7E8D3', color: '#8B4B27', Icon: Dumbbell };
    }
    
    // Família Cinza: Padrão (Tradicional, Todos) e Fallback
    return { bg: '#F0ECE4', color: '#5F685F', Icon: Utensils };
  };
  
  const tagStyle = getTagStyle(rawValue);
  const TagIcon = tagStyle.Icon;
  
  return (
    <div className={className} style={{ marginTop: '2px' }}>
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        backgroundColor: tagStyle.bg,
        color: tagStyle.color,
        fontSize: fontSizes.xs,
        fontWeight: '800',
        padding: '5px 10px',
        borderRadius: '9999px',
        whiteSpace: 'nowrap',
        transition: 'all 0.2s ease',
        border: `1px solid ${tagStyle.color}18`
      }}>
        <TagIcon size={13} strokeWidth={2} />
        {displayText}
      </span>
    </div>
  );
};
