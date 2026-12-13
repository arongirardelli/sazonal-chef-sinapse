// src/hooks/useSavedRecipes.ts
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase';
import { getSavedRecipeIds, addSavedRecipe, removeSavedRecipe } from '@/services/menuService';
import { addSavedRecipePoint, updateSavedRecipeCount } from '@/services/gamificationService';
import { announceLevelUp } from '@/lib/levelUpCelebration';
import { appToast as toast } from '@/lib/appToast';
import { toastStyles } from '@/lib/toastStyles';
import type { Recipe } from '@/types/supabase';
import { useTranslation } from 'react-i18next';

export function useSavedRecipes() {
  const { t } = useTranslation();
  const [userId, setUserId] = useState<string | null>(null);
  const [savedRecipeIds, setSavedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (user) {
        setUserId(user.id);
        const ids = await getSavedRecipeIds(user.id);
        setSavedIds(new Set(ids));
      }
    };
    init();
  }, []);

  const toggleSaved = useCallback(async (recipe: Recipe) => {
    if (!userId) {
      toast.error(t('savedActions.loginRequired'), {
        style: toastStyles.error
      });
      return;
    }

    const newSavedIds = new Set(savedRecipeIds);
    const isCurrentlySaved = newSavedIds.has(recipe.id);

    if (isCurrentlySaved) {
      newSavedIds.delete(recipe.id);
    } else {
      newSavedIds.add(recipe.id);
    }

    setSavedIds(newSavedIds); // Atualização otimista da UI

    try {
      if (isCurrentlySaved) {
        await removeSavedRecipe(userId, recipe.id);
      } else {
        await addSavedRecipe(userId, recipe.id);
      }
      
      // Confirma a persistência
      const confirmIds = await getSavedRecipeIds(userId);
      setSavedIds(new Set(confirmIds));
      
      const saved = confirmIds.includes(recipe.id);
      if (saved) {
        // Receita foi salva - adiciona pontos
        const res = await addSavedRecipePoint(userId, confirmIds.length);
        if (res?.leveledUp) {
          announceLevelUp(res.total_points);
        } else {
          toast.success(t('savedActions.added'), {
            style: toastStyles.success
          });
        }
      } else {
        // Receita foi removida - apenas atualiza contador
        await updateSavedRecipeCount(userId, confirmIds.length);
        toast.info(t('savedActions.removed'), {
          style: toastStyles.success
        });
      }
    } catch (error) {
      setSavedIds(savedRecipeIds); // Reverte em caso de erro
      toast.error(t('savedActions.error'), {
        style: toastStyles.error
      });
      console.error('Erro ao salvar receita:', error);
    }
  }, [userId, savedRecipeIds, t]);

  return { savedRecipeIds, toggleSaved };
}
