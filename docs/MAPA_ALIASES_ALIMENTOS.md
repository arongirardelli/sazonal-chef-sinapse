# Mapa de Aliases de Alimentos — RASCUNHO PARA REVISÃO DO NUTRICIONISTA

> **Este arquivo precisa da sua revisão antes de virar migração.**
> Gerado a partir do vocabulário real das 429 receitas (`structured_ingredients`)
> cruzado com os termos das 4 dietas reais de exemplo.
> Data: 2026-07-24

## Como funciona

Cada termo (venha da dieta ou do acervo) é normalizado para um **alimento canônico**,
que por sua vez pertence a um **grupo pai**.

```
"Patinho" (dieta)          → canônico: patinho        → pai: carne_bovina
"bife de alcatra" (receita)→ canônico: alcatra        → pai: carne_bovina
"carne moída" (receita)    → canônico: carne_moida    → pai: carne_bovina
```

Busca em duas camadas:
1. **Específica** — receitas cujo `main_foods` contém o canônico exato (`patinho`)
2. **Genérica** — receitas cujo `main_foods` contém o pai (`carne_bovina`)

A específica é ranqueada acima. Isso entrega tanto a receita exata quanto o
"mar de possibilidades" do acervo, sem contrariar a prescrição.

---

## ⚠️ Correção de uma análise anterior

Reportei antes que "grão de bico" tinha **0 receitas**. Estava errado: o acervo grafa
**"grão-de-bico"** (com hífens) e existem ~13 receitas. O erro veio de busca literal
sem normalização — exatamente o problema que esta camada resolve.

Buracos reais confirmados (0 receitas, mesmo normalizando): **patinho**, **lagarto**, **cará**.

---

## 1. Carne bovina → pai `carne_bovina`

| Canônico | Termos da dieta | Termos no acervo | Receitas |
|---|---|---|---|
| `patinho` | Patinho | — | **0** ⚠️ |
| `lagarto` | Lagarto | — | **0** ⚠️ |
| `alcatra` | Alcatra | bife de alcatra | 2 |
| `acem` | Acém | acém | 3 |
| `coxao` | Coxão mole ou duro | bife de coxão mole | 1 |
| `contra_file` | — | bife de contra-filé, bife de contrafilé | 5 |
| `file_mignon` | Filé Mignon | filé mignon | 2 |
| `maminha` | — | maminha | 1 |
| `musculo` | — | músculo bovino | 1 |
| `costela_bovina` | — | costela bovina | 1 |
| `carne_moida` | — | carne moída | 23 |
| `carne_seca` | — | carne seca | 7 |
| `carne_bovina` (genérico) | — | carne bovina em cubos, carne em cubos, rosbife | 3 |

**Total no grupo: ~49 receitas.** Patinho e lagarto caem no genérico e ainda assim
entregam volume — mas vale produzir receitas específicas, já que são os cortes que
você mais prescreve.

## 2. Frango → pai `frango`

| Canônico | Termos no acervo | Receitas |
|---|---|---|
| `frango` | peito de frango (41), frango em pedaços (4), frango desfiado (1), peito de frango cozido e desfiado (2) | ~48 |

Bem coberto.

## 3. Suínos → pai `porco`

| Canônico | Termos da dieta | Termos no acervo | Receitas |
|---|---|---|---|
| `lombo_suino` | Lombo Suíno, Filé Mignon Suíno | lombo de porco | 1 ⚠️ |
| `bisteca` | — | bisteca de porco | 2 |
| `costela_suina` | — | costela de porco, costelinha de porco | 2 |

**Embutidos (classificar como `indulgente`, fora da sessão dieta):**
bacon (13), linguiça toscana (6), linguiça calabresa (3), linguiça paio (2),
presunto cozido (4), presunto parma (1), salsicha (1), torresmo (1), guanciale (1).

## 4. Peixes → pai `peixe`

| Canônico | Termos da dieta | Termos no acervo | Receitas |
|---|---|---|---|
| `tilapia` | — | filé de tilápia | 3 |
| `salmao` | — | salmão, salmão fresco, filé de salmão | 6 |
| `bacalhau` | — | bacalhau dessalgado e desfiado | 3 |
| `peixe_branco` | Filé Peixe | filé de peixe branco, posta de peixe branco, peixe inteiro | 6 |
| `atum` | Atum conserva natural | atum em lata, atum (em água), atum fresco | 8 |
| `sardinha` | — | sardinha em lata | 2 |

**Total no grupo: ~28 receitas.** "Filé Peixe" da dieta casa com o grupo inteiro.

## 5. Frutos do mar → pai `frutos_do_mar`
camarão (6), lula (1), polvo (1), mexilhão (1) — 9 receitas.

## 6. Ovo → pai `ovo`
ovo inteiro (112 + 1 + 4 em categorias diferentes), clara de ovo (4),
gema de ovo (1), ovos (1), ovo de codorna (1) → **~123 receitas**. Muito bem coberto.

> ⚠️ Inconsistência: "ovo inteiro" está catalogado em `Mercearia`, `Laticínios` e `null`.
> Vale padronizar na Fase 2.

## 7. Carboidratos

| Canônico | Termos da dieta | Termos no acervo | Receitas |
|---|---|---|---|
| `arroz` | Arroz | agulhinha (7), arbóreo (5), integral (3), japonês (3), bomba, branco, cozido, arroz (2) | ~23 |
| `feijao` | Feijão | preto (6), carioca (2), branco (2), fradinho, vermelho, cozido | ~13 |
| `batata` | Batata | batata (19), batata asterix, batata em flocos | ~21 |
| `batata_doce` | — | batata doce | 8 |
| `mandioca` | Mandioca | mandioca (7), farinha de mandioca (6) | ~13 |
| `mandioquinha` | Mandioquinha | mandioquinha | 4 |
| `inhame` | Inhame | inhame | 4 |
| `cara` | Cará | — | **0** ⚠️ |
| `macarrao` | Macarrão (chega como "Macarr?o") | yakisoba (3), de arroz (2), caracol, lámen | ~7 |
| `lentilha` | Lentilha | lentilha (10), lentilha vermelha | ~11 |
| `grao_de_bico` | Grão de Bico | grão-de-bico (9+1), cozido (3+1), farinha (7) | ~13 |
| `quinoa` | Quinoa | quinoa (8) | 8 |
| `cuscuz` | Couscous marroquino, Cuscuz | cuscuz marroquino | 1 ⚠️ |
| `tapioca` | Tapioca | goma de tapioca (7), tapioca granulada (2) | 9 |
| `aveia` | Aveia | em flocos (13+1), farinha de aveia (2), flocos finos | ~17 |
| `pao` | Pão de forma, Pão integral | forma (7+2), francês (6), italiano (4), integral (2), wrap (2), hambúrguer (2), sírio, baguete, hot dog, fermentação natural | ~28 |
| `fuba` | — | fubá mimoso (4), para polenta (2), para angu | 7 |

**Indulgente (fora da sessão dieta):** batata palha (4), biscoito de arroz.

## 8. Suplementos → pai `suplemento`
whey protein (13), creatina (0 — não é alimento de receita).

---

## Buracos prioritários de acervo

Ordenados por impacto (frequência na prescrição × falta de receita):

1. **`patinho`** — 0 receitas, e é o primeiro corte listado em todas as 4 dietas
2. **`lagarto`** — 0 receitas
3. **`cara`** — 0 receitas
4. **`lombo_suino`** — 1 receita
5. **`cuscuz`** — 1 receita
6. **`coxao`** — 1 receita
7. **`macarrao`**, **`mandioquinha`**, **`inhame`** — 4 a 7 receitas (aceitável, mas magro)

Estratégia acordada: cobrir tanto o específico ("patinho ao forno") quanto o genérico
("carne de panela") — o genérico multiplica cobertura para todos os cortes de uma vez.

---

## Pendências de decisão (nutricionista)

1. **Cortes bovinos entre si** — "patinho" deve casar com receitas de "carne moída"?
   Tecnicamente é o mesmo animal e o paciente pode moer o patinho. Faz sentido clinicamente?
2. **`preparation_style`** — onde fica a linha entre `leve` e `moderado`?
   Proposta: `leve` = grelhado/assado/cozido/refogado com ≤1 colher de óleo;
   `moderado` = refogado com mais gordura, queijo em quantidade moderada;
   `indulgente` = frito, empanado, molho cremoso, embutido.
   A sessão dieta mostraria só `leve` — ou `leve` + `moderado`?
3. **Embutidos** — bacon/linguiça/presunto ficam sempre fora da sessão dieta,
   mesmo quando o paciente tem "refeição livre 2x na semana" prescrita?
