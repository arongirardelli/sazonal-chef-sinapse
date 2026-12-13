/**
 * Oferta brasileira (Hotmart) em um lugar só, para a página de assinatura, o
 * paywall de acesso bloqueado e o modal de paywall dizerem exatamente a mesma coisa.
 *
 * Conferido no checkout em 2026-10-04:
 * - Mensal R$ 29,90/mês e anual R$ 299/ano; os dois mostram "7 dias grátis" no
 *   próprio checkout para assinaturas elegíveis (a Hotmart valida a elegibilidade).
 * - Pagamento por cartão de crédito, Pix, boleto ou PayPal.
 * - Garantia de 7 dias depois da cobrança, com reembolso integral pela Hotmart.
 * Teste + garantia formam o selo de 15 dias, o mesmo da landing (sazonalchef.com).
 * Quem já usou o teste (paywall, modal, teste vencido) não tem novo período grátis:
 * para essa pessoa vale só a garantia de 7 dias, com o selo de 7 dias.
 */

export const SUB_IMG = '/subscription';

export const PAYMENT_METHODS = ['Cartão de crédito', 'Pix', 'Boleto', 'PayPal'] as const;

export const UNLOCKS = [
  { key: 'diet', title: 'Leitura da sua dieta', text: 'Foto ou PDF do plano do nutricionista.' },
  { key: 'recipes', title: 'Receitas da sua dieta', text: 'Só com os alimentos liberados em cada refeição.' },
  { key: 'menu', title: 'Cardápio da semana', text: 'A semana inteira planejada em minutos.' },
  { key: 'list', title: 'Lista de compras', text: 'Somada e separada por setor do mercado.' },
  { key: 'filters', title: '+800 receitas', text: 'Filtros por restrição, tempo e dificuldade.' },
  { key: 'calc', title: 'Calorias calculadas', text: 'Somadas pelos ingredientes, nunca no chute.' },
] as const;

export const DISHES = [
  'strogonoff-caju',
  'salmao-iogurte',
  'pao-abacate-ovo',
  'moqueca-peixe',
  'panqueca-banana',
  'berinjela-parmegiana',
  'brownie-feijao',
  'frango-brocolis',
] as const;

export const GUARANTEE_STEPS = [
  { when: 'Dias 1 a 7', title: '7 dias grátis', text: 'No checkout, para assinaturas elegíveis. Nenhuma cobrança no teste.' },
  { when: 'Depois do teste', title: 'Primeira cobrança', text: 'Só se você continuar. Cancelou antes? Não paga nada.' },
  { when: 'Até 7 dias depois', title: '100% de volta', text: 'Pediu o reembolso, a Hotmart devolve o valor integral.' },
] as const;

/** Para quem já usou os 7 dias grátis: acesso na hora + garantia de 7 dias. */
export const GUARANTEE_STEPS_NO_TRIAL = [
  { when: 'Hoje', title: 'Acesso de volta', text: 'Assim que o pagamento for aprovado, o app completo volta a funcionar.' },
  { when: 'Até 7 dias depois', title: '100% de volta', text: 'Não gostou? Peça o reembolso e a Hotmart devolve o valor integral.' },
  { when: 'Quando quiser', title: 'Cancele em 1 clique', text: 'Sem multa e sem fidelidade, pela área do comprador da Hotmart.' },
] as const;

export const SUB_FAQ_NO_TRIAL_FIRST = {
  q: 'Já usei os 7 dias grátis. Como funciona agora?',
  a: 'O período grátis vale uma vez por conta. Ao assinar, o acesso volta assim que o pagamento for aprovado, e você ainda tem a garantia de 7 dias: se não gostar, a Hotmart devolve 100% do valor.',
} as const;

export const SUB_FAQ = [
  {
    q: 'Como funcionam os 7 dias grátis e a garantia?',
    a: 'Assinaturas elegíveis começam com 7 dias grátis no checkout da Hotmart, sem cobrança. Se você continuar, a primeira cobrança acontece depois do teste e ainda vale a garantia de 7 dias para pedir o reembolso integral. São até 15 dias para decidir.',
  },
  {
    q: 'Quais são as formas de pagamento?',
    a: 'Cartão de crédito, Pix, boleto ou PayPal, em ambiente seguro da Hotmart.',
  },
  {
    q: 'Como eu cancelo?',
    a: 'Quando quiser, sem multa e sem fidelidade, pela área do comprador da Hotmart (consumer.hotmart.com).',
  },
] as const;
