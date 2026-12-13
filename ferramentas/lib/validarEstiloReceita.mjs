const TRAVESSAO = /[—–]/

export function dicaTemTituloValido(dica) {
  const match = String(dica || '').match(/^([^:]{3,40}):\s+\S/)
  const titulo = match?.[1]?.trim()

  return Boolean(
    titulo &&
    titulo.split(/\s+/).length <= 6 &&
    /^[A-ZÀ-Ý0-9]/.test(titulo),
  )
}

/** Regras editoriais que valem para qualquer origem de receita. */
export function validarEstiloReceita(receita) {
  const erros = []
  const textos = [
    ['descrição', [receita.description || '']],
    ['preparo', receita.instructions || []],
    ['dica', receita.tips || []],
  ]

  for (const [campo, lista] of textos) {
    lista.forEach((texto, index) => {
      if (TRAVESSAO.test(texto)) {
        erros.push(`${campo} ${index + 1} tem travessão: "${texto.slice(0, 60)}…"`)
      }
    })
  }

  ;(receita.tips || []).forEach((dica, index) => {
    if (!dicaTemTituloValido(dica)) {
      erros.push(`dica ${index + 1} fora do padrão "Título Curto: explicação": "${dica.slice(0, 60)}…"`)
    }
  })

  return erros
}
