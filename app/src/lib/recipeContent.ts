const LEADING_SECTION_MARKER = /^▶️\s*/u

/**
 * Identifica cabeçalhos editoriais dentro do modo de preparo.
 *
 * O teste usa a presença de letras minúsculas, em vez de uma lista fixa de
 * caracteres. Assim, funciona em português e espanhol e aceita pontuação
 * legítima em títulos como `CALDA SIMPLES (OPCIONAL)` e `"RICOTA"`.
 */
export function isRecipeSectionTitle(line: string): boolean {
  const value = line.replace(LEADING_SECTION_MARKER, '').trim()

  if (!value || value.length >= 60 || !/\p{L}/u.test(value)) return false
  if (line.trimStart().startsWith('▶️')) return true

  return !/\p{Ll}/u.test(value)
}

export function formatRecipeSectionTitle(line: string): string {
  return line.replace(LEADING_SECTION_MARKER, '').trim()
}
