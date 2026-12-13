// A coluna recipes.difficulty tem variação de grafia no banco (ex.: "fácil"
// minúsculo, "Moderado" como sinônimo de "Médio") — normaliza antes de
// bater no mapa de chaves de tradução, pra essas receitas não caírem no
// fallback pt-BR bruto quando o app está em es-419.
const DIFFICULTY_KEY_BY_NORMALIZED: Record<string, string> = {
  'facil': 'facil',
  'medio': 'medio',
  'moderado': 'medio',
  'dificil': 'dificil',
}

export function getDifficultyLabelKey(raw: string | undefined | null): string | undefined {
  if (!raw) return undefined
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/á/g, 'a')
    .replace(/é/g, 'e')
    .replace(/í/g, 'i')
  return DIFFICULTY_KEY_BY_NORMALIZED[normalized]
}
