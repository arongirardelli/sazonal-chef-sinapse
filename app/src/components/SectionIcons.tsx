import React from 'react';
import { Leaf, Timer, Sparkles } from 'lucide-react';

// Ícone para "Tesouros da Estação"
export const SeasonalIcon: React.FC<{ size?: number }> = ({ size = 24 }) => {
  return <Leaf size={size} strokeWidth={1.8} />;
};

// Ícone para "Pratos em 30 Minutos"
export const QuickIcon: React.FC<{ size?: number }> = ({ size = 24 }) => {
  return <Timer size={size} strokeWidth={1.8} />;
};

// Ícone para "Feito Para Você"
export const PersonalizedIcon: React.FC<{ size?: number }> = ({ size = 24 }) => {
  return <Sparkles size={size} strokeWidth={1.8} />;
};
