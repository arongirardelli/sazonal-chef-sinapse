import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppPreferences } from '../contexts/AppPreferencesContext';

interface SectionHeaderProps {
  title: string;
  subtitle: string;
  icon?: React.ReactNode;
  className?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  icon,
  className = ''
}) => {
  const { fontSizes } = useAppPreferences();
  const { t } = useTranslation();

  return (
    <div className={`sc-section-header ${className}`}>
      {icon && <div className="sc-section-icon">{icon}</div>}
      <div className="sc-section-copy">
        <span className="sc-section-eyebrow">{t('home.chefSelection')}</span>
        <h2 className="sc-display" style={{ fontSize: `clamp(${fontSizes['2xl']}, 4vw, 34px)` }}>
          {title}
        </h2>
        <p style={{ fontSize: fontSizes.base }}>{subtitle}</p>
      </div>
      <ArrowRight className="sc-section-arrow" aria-hidden="true" />
    </div>
  );
};
