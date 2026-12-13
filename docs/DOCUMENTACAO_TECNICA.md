# Sazonal Chef: documentação técnica e funcional

Versão de 01/12/2026 (motor de sugestão v2, seção 5). Autor do produto: Aron Girardelli (Nutrição USP-SP).

Este documento descreve o que o Sazonal Chef faz, como cada funcionalidade funciona por dentro e quais regras não podem ser quebradas. Foi escrito para quem vai reimplementar essas funcionalidades em outro aplicativo (o ecossistema de treino e nutrição), então a lógica está descrita de forma independente de plataforma. A implementação atual aparece como referência, com nomes de tabelas e funções, para quem quiser comparar.

Não estão aqui: chaves, credenciais, integrações de pagamento e webhooks. Essas partes são específicas do Sazonal Chef como produto avulso e não fazem parte do que vai para o ecossistema.

---

## 1. Visão geral

O Sazonal Chef é um aplicativo de receitas e planejamento de refeições. Público: qualquer pessoa que cozinha, do estudante que mora sozinho à família, com uma camada específica para quem segue dieta prescrita por nutricionista.

Funcionalidades principais:

| # | Funcionalidade | O que entrega |
|---|---|---|
| 1 | Catálogo de receitas | 834 receitas com ingredientes estruturados, calorias calculadas, tags de dieta, foto e, em parte, vídeo |
| 2 | Leitura de dieta | O usuário envia o PDF ou a foto da dieta do nutricionista; a IA extrai refeições e alimentos autorizados |
| 3 | Sugestão por dieta | Para cada refeição da dieta, sugere receitas que usam só os alimentos autorizados ali |
| 4 | Cardápio semanal | O usuário escolhe dias e refeições; o app monta a semana e permite trocar receita por receita |
| 5 | Lista de compras | Gerada do cardápio, somando cada ingrediente de todas as receitas e agrupando por seção do mercado |
| 6 | Gamificação | Pontos por uso e 14 níveis de chef |
| 7 | Coleções de parceiros | Coleção de uma nutricionista parceira com 239 receitas e 87 vídeos de preparo |
| 8 | Dois idiomas | Português (Brasil) e espanhol (América Latina), com receitas traduzidas |

Regra central do produto: **a sugestão é aliada do nutricionista, nunca concorrente**. O app nunca altera a dieta, nunca troca um alimento prescrito por outro e nunca estima caloria.

---

## 2. Arquitetura atual

| Camada | Tecnologia hoje |
|---|---|
| Front-end | Vite, React 19, TypeScript, React Router 7, Tailwind 4. SPA instalável (PWA) |
| Banco | Postgres (Supabase), com a lógica de sugestão em funções SQL |
| Funções de servidor | Edge Functions em Deno (Supabase) |
| Armazenamento de mídia | Buckets de imagem e vídeo das receitas |
| IA | Gemini pelo Vertex AI (Google Cloud), só na leitura da dieta |
| Hospedagem | Vercel |

**Migração planejada:** hospedagem, banco e funções vão para a Cloudflare (Pages, D1 ou Postgres externo, Workers, R2). A lógica descrita neste documento não muda com a migração; mudam só os nomes dos serviços. Onde a lógica hoje é SQL de Postgres (seção 5), a reimplementação pode ser em SQL ou em código de aplicação, com o mesmo resultado.

---

## 3. Modelo de dados

### 3.1 Receita (`recipes`)

| Campo | Tipo | Observação |
|---|---|---|
| `id` | uuid | |
| `title`, `description` | texto | |
| `category` | texto | Uma de: `café da manhã`, `almoço`, `lanche`, `jantar`, `sobremesa` |
| `time` | inteiro | Minutos de preparo |
| `difficulty` | texto | Fácil, Médio, Difícil |
| `diet` | texto | Tradicional, Vegetariana, Vegana, Sem Glúten, Sem Lactose, Low Carb, Proteica etc. |
| `servings` | inteiro | Número de porções que a receita rende |
| `calories` | inteiro | Kcal **por porção**, sempre calculada (seção 7) |
| `instructions` | lista de texto | Passos do preparo |
| `tips` | lista de texto | Dicas do chef no formato `"Título Curto: explicação"` |
| `tags` | lista de texto | |
| `structured_ingredients` | JSON | Lista de ingredientes (formato abaixo) |
| `image_url`, `video_url`, `video_poster_url` | texto | Mídia sempre hospedada no próprio armazenamento |
| `preparation_style` | texto | `leve`, `moderado` ou `indulgente` (seção 5.4) |
| `main_foods` | lista | Alimentos principais canônicos (ex.: `frango`, `arroz`) |
| `main_food_groups` | lista | Grupos desses alimentos (ex.: `frango` está no grupo `frango`; `patinho` no grupo `carne_bovina`) |
| `secondary_kcal` | JSON | Kcal por porção de cada grupo secundário (tempero, molho, gordura de preparo) |
| `macros_porcao` | JSON | Kcal, proteína, carboidrato e gordura por porção calculados dos ingredientes, mais `completo` e `faltando` (seção 5.6) |
| `main_food_grams` | JSON | Gramas por porção, já cozidas, de cada grupo principal (base da porção ajustada) |
| `origens` | lista | Origens animais presentes na receita: `carne`, `ovo`, `laticinio`, `mel` (seção 5.7) |
| `collection_id`, `market_scope` | | Coleção de parceiro e mercado (Brasil, LATAM ou ambos) |

Formato de um ingrediente:

```json
{
  "name": "Chocolate em pó",
  "quantity": 4,
  "unit": "colheres de sopa",
  "display": "4 colheres de sopa de Chocolate em pó",
  "household_display": "aprox. 24g"
}
```

`main_foods`, `main_food_groups`, `preparation_style`, `secondary_kcal`, `macros_porcao`, `main_food_grams` e `origens` são **derivados**: um processo de pós-publicação recalcula esses campos a partir dos ingredientes (seção 5.5). Nunca preencher à mão.

### 3.2 Ontologia de alimentos (`food_aliases`)

É o coração do casamento entre dieta e receita. Cada linha liga um nome como aparece no mundo real a um alimento canônico e a um grupo.

| Campo | Exemplo |
|---|---|
| `alias_raw` | "Peito de frango grelhado" |
| `alias_norm` | "peito de frango grelhado" (minúsculo, sem acento, sem pontuação) |
| `canonical` | `frango` |
| `parent` | grupo pai, quando existe (ex.: `patinho` tem pai `carne_bovina`) |
| `food_kind` | `proteina`, `carboidrato`, `suplemento`, `fruta`, `laticinio` ou `outro` |

Hoje são 737 apelidos: 140 de proteína, 160 de carboidrato, 70 de laticínio, 53 de fruta, 4 de suplemento e 310 de "outro" (temperos, molhos, gorduras, hortaliças). Ingrediente que não está na ontologia é tratado como ausente na checagem de dieta, então todo ingrediente novo precisa ganhar um apelido. Havia uma visão de auditoria (`ontologia_lacunas`) que lista ingredientes de receitas sem entrada na ontologia.

### 3.3 Tabelas nutricionais

- `food_kcal`: kcal por 100 g de cada canônico (112 linhas), valores TACO/TBCA para alimento já cozido, como as dietas prescrevem.
- `nutrientes`: kcal, proteína, carboidrato e gordura por 100 g, mais `gramas_por_unidade` (peso de 1 unidade, ex.: 1 ovo; 1 scoop de whey = 30 g) e `fator_coccao` (peso cozido / peso cru, seção 5.6).
- `food_aliases.origem`: origem animal do alimento (`carne`, `ovo`, `laticinio`, `mel`), usada no perfil vegetariano/vegano.
- `alimentos`: composição por 100 g de alimentos específicos (124 linhas: manteiga, ricota, mel, leite de coco, tâmara, arroz cru...), cada uma com a fonte (TACO 4ª ed. primeiro, USDA FoodData Central quando a TACO não tem, rótulo para produto de marca). `cru_de` marca a versão crua de um canônico cujo valor em `nutrientes` é do cozido.
- `food_aliases.alimento`: liga o nome do ingrediente ao alimento específico. Sem ligação, vale o valor do grupo em `nutrientes`.
- `medidas_caseiras`: peso de cada medida por alimento ou por canônico (xícara, colheres, unidade pequena, média e grande, fatia, lata, caixinha, pote, scoop...). A linha `ml` é a densidade (g por ml), de onde saem as medidas de volume sem linha própria. Detalhes na seção 5.6.

### 3.4 Dados do usuário

| Tabela | Conteúdo |
|---|---|
| `user_diets` | Uma linha por usuário: a dieta já interpretada em JSON (`parsed`) e o modelo de IA usado. **O arquivo original nunca é guardado** |
| `user_menus` | Cardápio salvo: nome, período, se permite repetir receita, e `shopping_source` (ingredientes achatados de todas as receitas) |
| `menu_recipes` | Receita por dia e refeição (`day_of_week`, `meal_type`) e porções escolhidas (`servings`; nulo = rendimento original) |
| `user_settings` | Preferências, receitas salvas, pontos e nível de chef |
| `recipe_translations` | Tradução por receita e idioma (título, descrição, passos, dicas, ingredientes, tags) |

---

## 4. Leitura da dieta (IA)

### 4.1 Fluxo

1. O usuário envia PDF, JPG, PNG ou WEBP de até 15 MB.
2. O arquivo vai em base64 para a função de servidor, que exige usuário autenticado (dieta é dado de saúde, LGPD).
3. A IA devolve a estrutura da dieta em JSON.
4. Uma validação normaliza o resultado (4.3).
5. Só a estrutura é salva. O arquivo é descartado na hora.
6. A tela de confirmação mostra refeições e alimentos para o usuário conferir antes de usar.

### 4.2 Estrutura extraída

```json
{
  "meals": [
    {
      "label": "Almoço",
      "time": "12:30",
      "options": [
        {
          "items": [
            { "quantity": 120, "unit": "g", "alternatives": ["Patinho", "Alcatra", "Filé de peixe"], "free_amount": false, "raw": "120 gramas Patinho / Alcatra / Filé Peixe" },
            { "quantity": null, "unit": null, "alternatives": ["Salada de folhas"], "free_amount": true, "raw": "Salada à vontade" }
          ]
        }
      ]
    }
  ]
}
```

- `meals`: refeições na ordem do documento.
- `options`: blocos alternativos da mesma refeição ("Opção 1", "Opção 2", blocos separados por "Ou").
- `alternatives`: alimentos que o nutricionista autorizou naquela linha. É o que decide **quais** receitas entram.
- `quantity` e `unit` calculam os macros-alvo da opção e a porção ajustada à dieta (seção 5). Nunca decidem se uma receita entra, e item sem quantidade não reprova a dieta: só fica fora da conta de macros.

### 4.3 Regras de extração (prompt e pós-processamento)

O prompt pede ao modelo, entre outras regras:

1. Não somar nem juntar quantidades entre refeições.
2. "/" e "ou" dentro de uma linha separam alternativas da mesma linha.
3. Blocos separados por "Ou", "Opção 1", "Substituição" viram `options` adicionais.
4. "à vontade" e "a gosto" viram `free_amount = true`.
5. Ignorar texto livre: observações clínicas, instruções gerais, resumo de macros.
6. Item que remete a lista de substituição do próprio documento ("Proteína, ver lista 1") é trocado pelas opções da lista.
7. Exemplos entre parênteses viram alternativas: "carne magra (patinho, alcatra ou coxão mole)" vira três alternativas.
8. "c/" significa "com" e "s/" significa "sem": não separam alternativas.
9. Sem medida caseira no nome: "1 concha de feijão" vira "Feijão".
10. Foto torta ou manuscrita: ler só o legível e nunca inventar alimento.

Depois da resposta, o código ainda corrige o que o modelo erra com frequência:

- O modelo às vezes devolve só a lista de refeições, sem o objeto `meals` em volta (cerca de 43% dos testes). O código aceita os dois formatos.
- Separa alternativas que vieram numa string só, sem confundir fração ("1/2 pão") com separador e tratando "+" como "e".
- Limpa quantidade, medida caseira, parênteses explicativos e "à vontade" do nome.
- Normaliza unidades ("gramas", "gr" viram "g").
- Junta refeições repetidas com mesmo nome e horário (dietas em tabela vêm com uma linha por alimento).
- Descarta item sem alimento e refeição sem item.

### 4.4 Modelos e custo

- Cascata: `gemini-3.5-flash-lite` primeiro; `gemini-3.7-flash` só se a validação falhar.
- Comparativo de 28/11/2026 com 5 dietas reais: o lite acertou 100% em cerca de 3,7 s; o 3.7-flash acertou 100% em cerca de 12,7 s.
- Temperatura 0 e resposta obrigatoriamente em JSON.
- Custo atual: alguns centavos de real por leitura. A leitura acontece uma vez por dieta enviada, não a cada sugestão.

### 4.5 Sobre ler o PDF sem IA

Ponto levantado na reunião de 30/11. A recomendação é um modelo **híbrido**:

- **Parser determinístico primeiro** para PDFs com texto selecionável gerados por softwares de nutrição conhecidos (o layout se repete, dá para extrair por regra, custo zero).
- **IA como reserva** para foto, PDF escaneado, manuscrito e layouts desconhecidos, que são uma parte grande do uso real. Regra fixa não lê foto torta de dieta escrita à mão.

As regras da seção 4.3 valem para os dois caminhos e servem como especificação do parser.

---

## 5. Motor de sugestão por dieta

Versão 2, de 01/12/2026 (função `suggest_recipes_for_diet_meal`). Motivada pelo teste do nutricionista parceiro com a dieta real de um paciente: o lanche prescrevia ovo ou atum com pão e vegetais, e a versão 1 sugeria bruschetta de abobrinha com ricota e mel e smoothie de banana, que usam só alimentos autorizados mas tiram a proteína da refeição.

### 5.1 Princípios

1. Uma receita só é sugerida se **todos os seus alimentos principais estão autorizados** na refeição. Nunca se troca um alimento por outro "equivalente em macro": a escolha do alimento é decisão clínica do nutricionista.
2. **Cada opção da refeição é uma alternativa fechada.** Blocos "Opção 1", "Ou", "Substituição" não se misturam: a receita tem que caber inteira em uma opção.
3. **Se a opção prescreve proteína, a receita mantém uma proteína autorizada.**
4. **Nada nutricional é estimado.** Macros vêm das tabelas; quando o cálculo não é confiável, o app diz isso em vez de mostrar número.

### 5.2 Entrada

- A refeição inteira, como extraída da dieta (`label`, `time`, `options[].items[]` com `quantity`, `unit`, `alternatives`, `free_amount`).
- Momento do dia (categoria ou horário, seção 5.4).
- Tempo máximo de preparo (opcional): 15, 30, 45 min ou qualquer.
- Perfil da dieta inteira (seção 5.7).

### 5.3 Passo a passo

**1. Resolver cada alternativa da dieta na ontologia** (`resolve_food`). Tentativas em ordem, fica a primeira que casar:

1. Nome exato normalizado.
2. Sem palavras de preparo ("grelhado", "cozido", "desfiado", "sem pele", "light" etc.).
3. Sem plural.
4. Maior prefixo conhecido com 4 letras ou mais ("frango xadrez" casa com "frango").
5. Sem a "embalagem" do nome ("bife de", "filé de", "omelete de", "salada de", "isca de").

Item composto é lido também por partes (`resolve_food_terms`): "Salada de folhas com azeite" autoriza hortaliça **e** gordura. Separadores: vírgula, "com", "e", "ou". Para os macros, cada alternativa usa uma só leitura, por prioridade: proteína, carboidrato, laticínio, fruta, gordura, resto ("Café com leite desnatado" conta o leite).

**2. Classificar os ingredientes de cada receita** (feito na publicação, seção 5.8):

- **Alimento principal:** proteína, carboidrato e suplemento sempre; fruta a partir de 50 g; laticínio a partir de 60 g.
- **Secundário:** todo o resto (tempero, molho, gordura de preparo, fruta ou laticínio em pouca quantidade).

**3. Para cada opção da refeição, a receita entra se:**

- usa pelo menos um grupo autorizado na opção, **e** todos os seus grupos principais estão autorizados na opção (contenção);
- **proteína:** se a opção tem item de proteína (food_kind `proteina`, ou whey; creatina não conta), a receita tem pelo menos uma dessas proteínas como alimento principal;
- **fora da dieta:** até **50 kcal** na porção da dieta, contadas pela receita inteira e já com os ajustes de preparo (passo 6). Para receitas sem macros verificados (5.6), vale a regra antiga (soma dos secundários não autorizados, com a tabela `food_kcal`) e, além dela, a porção da dieta não pode passar de 15% + 50 kcal acima das calorias dos alimentos que ela substitui;
- **refeição só de fruta ou laticínio:** se tudo o que a opção autoriza é fruta ou laticínio, só entram receitas de lanche, café da manhã ou sobremesa.

Se a receita cabe em mais de uma opção, fica a opção em que os macros chegam mais perto do alvo.

**4. Filtros gerais da receita:**

- nenhum secundário, mesmo autorizado, acima de **200 kcal por porção**;
- só preparo `leve` ou `moderado` (`indulgente` nunca é sugerido por dieta);
- tempo de preparo até o máximo escolhido;
- perfil vegetariano ou vegano (seção 5.7);
- coerência de horário (seção 5.4).

**5. Macros-alvo da opção** (`diet_meal_targets`). Para cada item com quantidade: gramas = `qty_in_grams(quantity, unit)`; macros = gramas × tabela `nutrientes` / 100. Cada item vale a **média das suas alternativas** (a dieta diz que são equivalentes). O alvo da opção é a soma dos itens. Item sem quantidade ou "à vontade" fica fora da conta e a tela avisa quantos ficaram de fora. A dieta nunca é reprovada por falta de quantidade.

Para comparar com uma receita, o alvo usado é o dos **itens que a receita cobre**: o resto da opção a pessoa come como prescrito, e o app mostra isso como "Complete com 150 g Arroz branco / Batata".

**6. Porção ajustada à refeição inteira e ajustes de preparo** (migrações `20261201220000` a `20261201232000`). Usa `recipes.composicao_porcao`: cada ingrediente da receita com peso pronto, kcal e macros por porção, gravado por `recalc_recipe_nutrition` com o mesmo cálculo dos macros.

*Casamento.* Cada item da opção (com quantidade) casa com o grupo da receita que mais pesa em caloria entre as alternativas dele; um item casa com um grupo e um grupo com um item. Hortaliça, água, tempero, cogumelo e alga não entram no casamento.

*Porção.* Antes vinha de um único alimento-âncora (proteína primeiro), o que errava quando a proteína era coadjuvante: na Rabanada de Leite de Coco o ovo só empana o pão, e ancorar em 60 g de ovo contra 25 g por porção dava 2,4 porções e 120 g de pão para 50 g prescritos. Agora a porção é a que melhor encaixa **todos** os alimentos casados, pesados pela caloria (mínimos quadrados):

    p = Σ (r_i × t_i) / Σ r_i²
    r_i = kcal do grupo i em 1 porção da receita; t_i = kcal prescrita do item

O que domina a receita manda; ingrediente pequeno quase não pesa. Passos de 0,05, entre 0,25 e 4, e reduzida (arredondando para baixo) até nenhum alimento casado passar de **2x o peso prescrito** (clara no lugar de ovo inteiro vale, 3x o peso não). Sem casamento, vale 1 porção da receita.

*Fora da dieta*, pela receita inteira: kcal da porção da dieta − Σ min(p × r_i, t_i) − itens neutros. Passar do prescrito também conta como fora. Neutros: água, tempero, adoçante, grupos livres da opção ("à vontade") e hortaliça ou cogumelo quando a opção tem hortaliça; quando não tem, só até 30 kcal de hortaliça são livres.

*Ajustes de preparo*, propostos quando o ingrediente não é da dieta e economiza 10 kcal ou mais na refeição, com valores das tabelas (nunca estimados):

| Código | Ingrediente | Troca | Economia |
|---|---|---|---|
| `adocante` | açúcar, açúcar mascavo, mel | adoçante culinário | 100% (adoçante = 0 kcal) |
| `air_fryer` | óleo de fritura por imersão; ou gordura até 15 g/porção usada para dourar, fritar, selar ou grelhar na frigideira (sem refogado) | air fryer sem óleo | 100% |
| `menos_oleo` | gordura de refogar ou untar em frigideira ou panela (receita sem forno) | 1 colher de chá (5 g) na refeição | o que passa de 5 g |
| `leite_vegetal` | leite de coco | bebida vegetal sem açúcar | diferença para `nutrientes.leite_vegetal` |

A receita entra se o fora da dieta, depois dos ajustes, ficar em até 50 kcal **e** os ajustes tirarem no máximo 40% das calorias da porção (mais que isso a receita vira outra: o Pudim de Pão com Leite de Coco perderia 48% e fica de fora).

Carboidrato ou outro item da dieta coberto em menos de 60% vira complemento com o que falta, nas alternativas da dieta (`parcial: true`).

**Proteína coberta em parte nunca vira outra carne ao lado** (migração `20261201241000`). O complemento é a própria proteína da receita: `{"tipo": "proteina", "parcial": true, "reforco": true, "alternativas": ["Salmão"], "quantidade": 70, "unidade": "g", "proteina_g": 16, "kcal": 145}`. Gramas = (proteína prescrita menos a que a porção entrega) / proteína por grama daquele alimento na receita (`composicao_porcao`, peso pronto), arredondadas em 5 g; `kcal` é a caloria desse reforço pela mesma composição. Só aparece com 4 g de proteína faltando ou mais. Exemplo medido: Salmão Assado com Aspargos, 0,4 porção, "Mais 70 g de Salmão" (antes: "70 g de Peito de frango / Patinho").

**7. Macros da porção ajustada** = porções × macros por porção da receita, menos o que os ajustes tiram de cada ingrediente. As kcal partem da caloria publicada (igual à calculada nas receitas verificadas).

**8. Ordenação:**

1. Categoria igual ao momento da refeição.
2. Casamento específico (usa o alimento exato da dieta) antes do genérico (mesmo grupo).
3. Cobre o carboidrato prescrito na opção antes de não cobrir.
4. Menor distância de macros: `3 × |ΔP| / max(P_alvo, 10) + 1,5 × |ΔC| / max(C_alvo, 15) + 1 × |ΔG| / max(G_alvo, 8)`, só para receitas com macros verificados (5.6); as outras vêm depois.
5. Até 15 kcal fora da dieta antes do resto.
6. Leve antes de moderado.
7. Maior avaliação.

**Saída por receita:** `match_type`, `outside_kcal` (fora da dieta já com os ajustes), `opcao`, `cobre_carboidrato`, `porcoes_dieta`, `porcao_origem` (`dieta` ou `receita`), `porcao_kcal`, `porcao_proteina`, `porcao_carboidrato`, `porcao_gordura` (já com os ajustes; macros nulos quando não verificados), `macros_verificados`, `alvo_*` (soma dos itens casados), `complementos` (itens da opção que a receita não cobre e o que falta dos cobertos em parte, com `parcial`), `score`, `ancora` (o alimento casado de maior peso: `grupo`, `item`, `g_prescrito`, `g_receita_porcao`), `ajustes` (`[{codigo, nome, economia_kcal}]`), `fora_sem_ajuste` (fora da dieta se a receita for feita como está) e `equivalencia` (`[{grupo, item, g_prescrito, g_receita, cobertura}]` de cada alimento casado). Depois, o app tira receitas de outro mercado e aplica a tradução.

Exemplo medido (Refeição 3 de uma dieta real: 2 fatias de pão, 60 g de atum, frango ou 2 ovos, 15 g de ricota, salada, 200 g de salada de fruta): a Rabanada de Leite de Coco saiu de 2,4 porções e 770 kcal para 0,9 porção e 185 kcal, com 32 kcal fora da dieta depois de três ajustes (bebida vegetal no lugar do leite de coco, air fryer sem óleo, adoçante no lugar do açúcar).

**O que a tela mostra:** a meta da refeição por opção (kcal, proteína, carboidrato, gordura); chips de tempo; e em cada receita: a opção, "Para sua dieta: X porção(ões)", os macros dessa porção (ou "macros em revisão"), o selo "+N kcal fora da dieta", a linha "Para caber na dieta:" com os ajustes (o toque mostra quanto ficaria fora sem eles), "Complete com" o que falta, inteiro e um item por linha (reforço da proteína primeiro, depois carboidrato, depois o resto; a lista de alternativas nunca é cortada: "130 g de Arroz, Feijão, Batata ... ou Quinoa") e a caloria por porção original da receita ("321 kcal/porção"). Receita sem macros verificados mostra só a pílula de kcal (`KcalChip`) e "macros em revisão".

**Linguagem visual** (`src/components/diet/DietVisuals.tsx`). Ícones 3D gerados pelo Codex (`scripts/gerar-icones-dieta.py`, WebP de 192 px com fundo transparente em `src/assets/dieta/`): chama (kcal), frango e ovo (proteína), pão e trigo (carboidrato), azeite e azeitona (gordura), balança (porção), tigela de frutas (complemento), colher com brilho (ajustes) e um por ajuste (adoçante, air fryer, colher de chá de óleo, bebida vegetal). Cada macro tem uma cor fixa em todas as telas (proteína verde, carboidrato dourado, gordura terracota). Peças:

- `MacroTiles`: quatro blocos com ícone, valor e uma faixa da cor do macro (meta da refeição e página da receita).
- `EnergySplitBar`: barra "De onde vêm as calorias", com a parte de cada macro na energia (P e C x 4, G x 9).
- `MacroInline`: pílulas compactas do card.
- `KcalMeter`: calorias da porção contra as calorias dos alimentos da dieta que ela substitui, com a marca da meta.
- `AdjustPills`: cada ajuste como pílula com ícone e as kcal economizadas; o toque mostra a troca completa.
- `KcalChip`: caloria sozinha (receita com macros em revisão).
- `ComplementList`: o que falta na refeição, com ícone por tipo; na página da receita cada item tem a caixa "Vou incluir" (`MealComplementCard`).

Na página da receita, a equivalência vira um fluxo "Na dieta 40 g → Na receita 50 g por porção = Sua refeição 0,9 porção" (a frase completa fica no leitor de tela e no toque), e cada ingrediente com ajuste ganha o ícone da troca e uma faixa âmbar.

### 5.4 Momento do dia

O **nome da refeição manda**: "Almoço", "Jantar", "Ceia", "Pré-treino", "Lanche" definem o momento. Só quando o nome é genérico ("Refeição 3") vale o horário:

| Horário | Momento |
|---|---|
| 04:00 a 10:29 | café da manhã |
| 10:30 a 14:59 | almoço |
| 15:00 a 18:29 | lanche |
| 18:30 a 23:59 | jantar |
| madrugada | lanche (ceia) |

Sem horário e sem nome claro, o horário é estimado pela posição: a primeira refeição às 07:00, a última às 20:30, as outras distribuídas entre elas.

Regras por momento (evidência positiva: um prato de outra categoria só entra se a composição dele combina com o momento):

- **Café da manhã:** receitas de café e lanche. Prato de almoço ou jantar só entra se tiver um alimento típico de café (ovo, pão, tapioca, aveia, cuscuz, fruta, leite, iogurte, whey, abacate...), só alimentos aceitos de manhã, até 30 min e até 450 kcal.
- **Lanche:** receitas de lanche, café e sobremesa. Prato salgado só entra com núcleo de lanche (inclui frango, atum, sardinha), até 40 min e até 550 kcal.
- **Almoço e jantar:** tudo, menos sobremesa.

### 5.5 Estilo de preparo (`classify_preparation_style`)

- **Indulgente:** fritura, empanado, imersão; leite condensado, chantilly, maionese ou creme de leite; 50 g ou mais de gordura adicionada; sobremesa com 80 g ou mais de açúcar.
- **Leve:** método limpo (grelhar, assar, cozinhar, vapor, air fryer, refogar) sem gordura pesada adicionada e com menos de 30 g de açúcar. Azeite em pouca quantidade continua leve.
- **Moderado:** o resto.

### 5.6 Macros da receita e quando confiar neles

`recipes.macros_porcao` = soma, para cada ingrediente, de gramas × composição por 100 g / 100, dividida pelas porções (`recalc_recipe_nutrition`). Ingrediente marcado como opcional não entra.

**Composição usada, nesta ordem:**

1. o alimento específico ligado ao nome (`food_aliases.alimento` → `alimentos`), no estado em que entra na receita;
2. a versão crua do canônico (`alimentos.cru_de`: arroz, feijão, lentilha, grão-de-bico, quinoa, macarrão, fubá), quando o nome não diz "cozido", "assado", "grelhado", "desfiado", "enlatado", "conserva" etc.;
3. o valor do grupo em `nutrientes`, multiplicado pelo fator de cocção quando o grupo é de carne (a tabela tem a carne cozida e a receita lista o peso cru: aves e suínos 0,75, bovinos 0,70; pescados 1, porque já estão crus).

**Leguminosa** (feijão, lentilha, grão-de-bico) sem estado no nome: é crua se o modo de preparo manda cozinhá-la, deixar de molho, usar pressão ou diz "crua"; senão é tratada como já cozida (o caso mais comum: "junte o grão-de-bico").

**Óleo de imersão:** óleo ou azeite com 400 g ou mais na receita, ou a partir de 100 g quando o ingrediente diz "para fritar", é fritura e conta só a absorção (10%, linha `gordura_fritura`).

**Peso de cada medida** (`gramas_ingrediente`): grama e quilo diretos; ml vezes a densidade do alimento; medida de volume (colher de sopa 15 ml, chá 5, sobremesa 10, café 2,5, xícara 240, medida da lata 300) vezes a densidade; unidade, fatia, lata, caixinha, pote, scoop pela linha própria em `medidas_caseiras`. Um alimento específico não herda a medida do grupo (a amora não pesa como "1 fruta" de 120 g); só a versão crua usa as medidas do canônico. Pesos da USDA FoodData Central (porção nivelada) ou do rótulo brasileiro (lata, caixinha, pote, fatia, unidade de pão), sempre com a fonte na linha. Unidade abreviada ("un", "und") conta como unidade.

**Completo** (`macros_porcao.completo`) quando:

- nenhum ingrediente de 5 g ou mais ficou sem composição (`faltando`), **e**
- nenhum ingrediente que pesaria 20 kcal ou mais na receita está numa medida sem peso conhecido (`sem_medida`). Hortaliça, tempero, caldo, água e molho de tomate são exceção: o peso genérico do grupo basta, porque o erro de tamanho muda poucas calorias.

**Peso declarado pela receita** (migração `20261201240000`): quando a medida não tem peso específico na tabela ("4 postas de Salmão", "2 filés de Tilápia", "2 colheres de sopa de requeijão"), vale o peso que a própria receita declara no ingrediente, em `household_display` ("aprox. 720g") ou no texto ("(40g)"). Volume declarado ("aprox. 400ml") vira gramas pela densidade da tabela.

O peso nunca é chutado para alimento calórico: sem medida conhecida nem peso declarado, a receita fica incompleta e o item entra na fila.

**Verificação.** Os macros só são mostrados e só entram na ordenação quando a receita está completa **e** as kcal calculadas batem com a caloria publicada em até 15%. Em 01/12/2026, depois da tabela por alimento, 593 das 834 receitas ficaram completas. Nas 289 completas cuja caloria publicada divergia mais de 15%, a caloria publicada foi trocada pela calculada (migração `20261201200000`; os valores antigos ficam em `recipes_calorias_backup_20261201`, com o comando para desfazer no topo da migração). Conferindo as que mais divergiam, o erro era da publicada (brownie com 1.600 kcal por porção, feijoada com feijão cru calculado como cozido). Com o peso declarado pela receita, 744 das 834 ficaram completas e verificadas (as que divergiam seguiram a mesma troca, com backup). Hoje as 744 mostram macros; as 90 incompletas seguem em `calorias_divergentes` e nas filas de revisão, sem número exibido. Limite conhecido: carne com osso (costela) é pesada inteira, então o cálculo inclui o osso e superestima a porção; a receita deve listar o peso sem osso.

**Onde aparece no app.** Na sugestão por dieta (cards da tela /dieta, porção ajustada) e na página e no modal da receita (`src/components/RecipeMacros.tsx`): proteína, carboidrato e gordura por porção da receita, só com macros verificados.

Filas de revisão (views):

- `macros_lacunas`: ingredientes sem composição (ex.: levedura nutricional, ágar-ágar, psyllium);
- `medidas_lacunas`: ingrediente calórico em medida sem peso conhecido (ex.: creme de ricota light em colher, filé de frango em unidade, quadrado de chocolate);
- `calorias_divergentes`: receitas cuja caloria publicada não bate com o cálculo.

As metas da refeição (`diet_meal_targets`, seção 5.3) usam a mesma tabela por alimento, sem as versões cruas, porque a dieta prescreve o alimento pronto.

### 5.7 Perfil de proteína da dieta (`diet_profile`)

Calculado sobre a dieta inteira, a partir da origem de cada alimento (`food_aliases.origem`: carne, ovo, laticínio, mel; nulo = vegetal):

| Perfil | Quando | Efeito |
|---|---|---|
| onívora | alguma carne, ave ou peixe autorizada | nenhum filtro extra |
| vegetariana | nenhuma carne, mas ovo ou laticínio | nenhuma receita com ingrediente de carne, peixe, gelatina ou caldo de carne, nem como secundário |
| vegana | nenhuma origem animal | nenhuma receita com carne, ovo, laticínio ou mel |

O caso inverso (dieta com proteína animal recebendo só a versão vegetal) é coberto pela contenção, porque tofu e soja são proteína e precisam estar autorizados, e pela regra de proteína obrigatória (uma receita vegetal sem proteína nenhuma não passa).

### 5.8 Pós-publicação de receitas (`exec_pos_lote`)

Roda depois de cada lote de receitas publicado:

1. Classifica o estilo de preparo das receitas sem estilo.
2. Recalcula `main_foods` e `main_food_groups` pela ontologia.
3. Recalcula `secondary_kcal` por porção para cada grupo secundário.
4. Recalcula `macros_porcao`, `main_food_grams` (gramas cozidas por porção de cada grupo principal) e `origens` (`recalc_recipe_nutrition`).

Os macros (passo 4) usam a tabela por alimento e as medidas caseiras da seção 5.6. Os passos 2 e 3 ainda usam a conversão simples `qty_in_grams`: colher de sopa 15 g, colher de chá 5 g, colher de café 2 g, xícara 200 g, fatia 20 g, lata 300 g, dente 4 g, ramo 3 g, pitada 0,5 g, gota 0, kg e litro 1000, "a gosto" 0; unidade usa o peso unitário da tabela `nutrientes` (padrão 100 g; whey 30 g por scoop).

### 5.9 Resultado medido nas dietas reais (01/12/2026)

Quatro dietas reais salvas no app, 16 refeições. Nenhuma refeição perdeu todas as sugestões (a menor ficou com 5, um lanche de whey e leite); a de hidratação (água e chá) não tinha receita antes e continua sem. No lanche do caso do teste, a bruschetta de abobrinha, as bruschettas só de pão e os smoothies sem whey saíram; o topo passou a ser "Sanduíche com Patê de Ovos", "Bolinho de Bacalhau" e "Patê de Ricota com Atum".

### 5.9.1 Receita aberta pela dieta: porção, equivalência e preparo

O card da sugestão abre `/receita/:id?porcao_dieta=0.9&ancora=Pão de forma&g=40&gr=50&aj=leite_vegetal,air_fryer,adocante&mk=185&mp=6.6&mc=26.8&mg=5.6`. A página da receita então:

- Começa na opção **Minha refeição da dieta**: a receita inteira recalculada para `porcao_dieta` porções. As outras opções (1, 2, 4, rendimento original, vezes dias) continuam lá.
- Mostra a equivalência pelo alimento de maior peso, deixando claro que a porção vem da refeição inteira: "Na sua dieta: 40 g de Pão de forma (pronto). Esta receita tem 50 g por porção. Somando todos os alimentos da refeição, ela equivale a 0,9 porção da receita."
- Mostra kcal, proteína, carboidrato e gordura da refeição da dieta, os mesmos números do card (`mk`, `mp`, `mc`, `mg`, já com os ajustes), só com macros verificados.
- Com complementos (`cp`, JSON compacto `[quantidade, unidade, alternativas, tipo, reforco, proteina_g, kcal]`), o quadro "Para fechar sua refeição" logo abaixo dos macros: cada item que falta no prato com "Vou incluir"; quando todos estão marcados, "Refeição completa". A marcação fica na sessão do navegador.
- Com ajustes (`aj`), um aviso "Ajustes para a sua dieta" e, em cada ingrediente afetado, a troca: açúcar vira "Use adoçante culinário a gosto no lugar"; óleo vira "Dispense: faça na air fryer, sem óleo" ou "Use só 1 colher de chá"; leite de coco vira "Troque pela mesma quantidade de bebida vegetal sem açúcar". O ingrediente é achado pelo nome (`adjustmentFor` em `smartScaling.ts`); a conta de calorias é toda do banco.

A escala de ingredientes (`src/lib/smartScaling.ts`) corrige o que não é proporcional, sempre com uma nota curta no ingrediente:

| Caso | Regra |
|---|---|
| Ovo, gema, clara (em unidade) | inteiro, mínimo 1; nota com a conta exata quando arredonda mais de 10% |
| Louro, canela em pau, cravo, ramo | inteiro, mínimo 1 |
| Óleo de fritura (400 g ou ml ou mais, litro, ou "para fritar") | não escala: depende da panela |
| Óleo, azeite, manteiga em colher | mínimo 1 colher de chá (untar a panela) |
| Sal e especiarias | ao aumentar mais de 1,5x, sobem por fator^0,8 ("prove e ajuste"); abaixo de 1/4 de colher de chá vira 1 pitada |
| Menos de 1 kg ou 1 litro | passa para gramas ou mililitros |
| Menos de meia colher de sopa | passa para colher de chá |

No modo de preparo, as quantidades citadas nos passos ("2 xícaras de água") são escaladas; tempo e temperatura não mudam. Quando a quantidade muda, um quadro "Como fica o preparo nessa quantidade" explica o que muda, pelo que os passos pedem: forno (conferir o ponto antes em fôrma menor, duas fôrmas em vez de amontoar), pressão (o tempo depende do tamanho do pedaço; respeitar o mínimo de líquido da panela), carne e frango (não encurtar a cocção), frigideira (levas), cozimento em água (evaporação proporcionalmente maior) e redução de molho (guiar pela textura). Massa com fermento abaixo de metade da receita recebe o aviso de que perde precisão.

Nada disso altera caloria ou macros: eles são por porção e calculados no banco (5.6).

### 5.10 O que ainda não faz

- **Macros para todo o acervo:** 90 receitas ainda estão incompletas e não mostram macros; dependem das filas `macros_lacunas` e `medidas_lacunas`.
- **Validador de lote com a mesma tabela:** o validador de receita (`scripts/lib/validarReceita.mjs`) ainda calcula pela tabela por grupo (`scripts/lib/nutrientes.mjs`). Uma receita nova pode passar no validador e divergir no banco; o ideal é o validador consultar `alimentos` e `medidas_caseiras`.
- **Edição da dieta pelo nutricionista:** hoje o usuário não edita a dieta (por segurança). No ecossistema, o nutricionista poderia editar e o paciente receberia a versão nova.

---

## 6. Cardápio semanal e lista de compras

### 6.1 Cardápio

- O usuário escolhe, para cada dia da semana, quais refeições quer planejar (café, almoço, lanche, jantar, sobremesa).
- "Gerar cardápio" sorteia uma receita para cada espaço a partir do conjunto de receitas daquela categoria, sem repetir receita na semana (a não ser que o usuário permita repetição). Se faltar receita, avisa.
- Cada espaço pode ser trocado manualmente pelo catálogo. Espaços editados à mão são preservados quando o usuário gera de novo só parte da semana.
- Gerar de novo sobre um cardápio salvo pede confirmação.
- Cada receita do cardápio tem um seletor de porções (e um atalho para aplicar 1, 2, 4 ou o rendimento original a todas). Padrão: o rendimento original.
- Ao salvar, o cardápio grava as receitas por dia e refeição, com as porções, e monta `shopping_source`: todos os ingredientes de todas as receitas da semana, no idioma do usuário, com a quantidade de cada receita multiplicada por porções escolhidas / rendimento original.

### 6.1.1 Porções na receita

No modal e na página da receita, a pessoa escolhe para quantas porções vai cozinhar (1, 2, 4 ou o rendimento original) e por quantos dias. Total = porções × dias. As quantidades e as medidas caseiras são recalculadas na hora, só na tela (o dado salvo não muda): gramas arredondadas, medida caseira em quartos (½, ¾), item contável (ovo, dente, unidade) em metades, plural e singular ajustados. A caloria continua por porção; o total da escolha aparece ao lado. "A gosto" não muda.

### 6.2 Lista de compras

A partir de `shopping_source`, o app:

1. Remove itens que não se compram (água, gelo, pimenta-do-reino) e itens "a gosto" sem quantidade.
2. Junta o mesmo ingrediente escrito de jeitos diferentes ("contra-filé", "contrafilé" e "contra filé" viram um só).
3. Soma ovos, claras e gemas em ovos inteiros.
4. Converte unidades para a forma como se compra (gramas para unidades de cebola, ml para litro de leite, gramas para pacotes de biscoito).
5. Agrupa por seção do mercado: Hortifruti, Carnes e Peixes, Laticínios, Mercearia etc.
6. Mostra a medida caseira de referência quando ajuda ("aprox. 2 unidades").

Observação para a reimplementação: hoje essa etapa é um arquivo de regras escritas caso a caso. Na reimplementação vale trocar por uma **tabela de conversão por ingrediente** (nome canônico, seção do mercado, peso da unidade, unidade de compra), aproveitando a ontologia da seção 3.2.

---

## 7. Nutrição: calorias sempre calculadas

- Toda caloria e macro de receita é **calculada a partir dos ingredientes** pela tabela TACO/TBCA (com USDA como reserva para o que não existe nelas). Nunca é estimada. Uma auditoria encontrou erro de 23% a 71% para menos em receitas estimadas.
- Ingrediente marcado como opcional não entra na caloria da receita.
- **Validador de receita** (bloqueia a publicação):
  - caloria declarada diferente da calculada em mais de 15%;
  - tempo de cocção abaixo do mínimo de segurança alimentar para aquele corte;
  - proporção grão e líquido fora da faixa;
  - ingrediente listado e não usado no preparo, e passo que usa ingrediente que não está na lista.
- **Tags Sem Glúten e Sem Lactose** só com três condições: existe um substituto na receita, não há o alérgeno em nenhum outro ingrediente, e o prato normalmente levaria aquele ingrediente (não se marca farofa como "Sem Lactose").

---

## 8. Conteúdo e mídia

- Toda imagem e vídeo fica no armazenamento próprio. Nada de link para imagem de outro site.
- Fotos de banco de imagens com licença comercial, conferidas uma a uma antes de publicar. Nunca imagem com marca d'água ou crédito de terceiro.
- Padrão editorial: dica do chef sempre "Título Curto: explicação"; sem travessão nos textos.
- Coleção de parceiro: página própria, selo na receita e vídeo do preparo ao lado do modo de preparo.

---

## 9. Gamificação

Pontos por ver receita, salvar receita, montar cardápio (mais bônus semanal) e por dia de acesso. 14 níveis:

| Nível | Pontos |
|---|---|
| Aprendiz Culinário | 0 |
| Ajudante de Cozinha | 50 |
| Cozinheiro Amador | 125 |
| Cozinheiro Dedicado | 250 |
| Artesão Culinário | 450 |
| Chef de Fim de Semana | 750 |
| Chef da Brigada | 1.200 |
| Sous Chef | 1.900 |
| Chef Experiente | 2.900 |
| Chef de Cuisine | 4.200 |
| Mestre Culinário | 6.000 |
| Lenda Culinária | 8.500 |
| Ícone da Gastronomia | 12.000 |
| Sazonal Chef | 17.000 |

Subir de nível dispara uma celebração na tela.

---

## 10. Telas do app

| Rota | Tela |
|---|---|
| `/inicio` | Início: destaques, coleções, receitas do momento |
| `/categorias` | Catálogo com busca e filtros (categoria, dieta, dificuldade, tempo, ingrediente) |
| `/receita/:id` | Receita: foto ou vídeo, ingredientes, preparo, dicas, calorias, receitas parecidas |
| `/colecao/:slug` | Página de coleção de parceiro |
| `/dieta` | Dieta: envio, confirmação e sugestões por refeição |
| `/menu` | Cardápio semanal |
| `/shopping` | Lista de compras |
| `/salvos` | Receitas salvas |
| `/perfil` e subpáginas | Conta, preferências, notificações, privacidade, ajuda |

A versão em espanhol usa as mesmas telas com prefixo `/es`.

Fluxo da tela de dieta: **vazio** (convite para enviar) → **processando** → **confirmação** (refeições e alimentos lidos, número de refeições e de alimentos, botão "está correto") → **pronto** (abas por refeição, chips dos alimentos autorizados, sugestões com selo "+N kcal fora da dieta" quando houver).

---

## 11. Identidade visual

**Fontes:** Nunito para texto e interface; Cormorant Garamond para títulos.

**Cores (modo claro):**

| Token | Cor | Uso |
|---|---|---|
| `--sc-bg` | #F6F1E7 | Fundo |
| `--sc-surface` | #FFFDF8 | Cartões |
| `--sc-forest` | #173D2A | Títulos, marca |
| `--sc-green` | #265C3C | Ação principal |
| `--sc-green-soft` | #E4EEE5 | Fundos de destaque |
| `--sc-terracotta` | #A8582B | Acento quente |
| `--sc-amber` | #E7A45B | Destaques, selos |
| `--sc-cream` | #F1E3CC | Fundos secundários |
| `--sc-text` | #1E2B22 | Texto |
| `--sc-muted` | #667267 | Texto secundário |
| `--sc-border` | #E5DDCF | Bordas |

**Modo escuro:** fundo #101713, cartões #19231D, verde #7FB889, terracota #E0A06B, âmbar #F0B874, texto #F7F2E8.

**Forma:** cantos arredondados de 14, 20 e 28 px; sombras suaves esverdeadas; navegação inferior fixa no celular.

O CSS completo pode ser enviado à parte se a ideia for manter a identidade do Sazonal Chef numa aba do ecossistema. Se a interface seguir o layout do ecossistema, basta aplicar as regras de negócio deste documento.

---

## 12. Segurança e LGPD

- Dieta é dado de saúde: só usuário autenticado envia e lê a própria dieta; o banco restringe cada linha ao dono.
- O arquivo da dieta não é armazenado, só a estrutura extraída. O usuário pode apagar a dieta a qualquer momento.
- O app não prescreve, não diagnostica e não altera a dieta. Só o nutricionista altera.

---

## 13. O que levar para o ecossistema

**Já pronto para reaproveitar:**

1. Ontologia de alimentos (seção 3.2), tabelas TACO/TBCA e conversão de medidas.
2. Acervo de 834 receitas com ingredientes estruturados, calorias calculadas, traduções e mídia.
3. Prompt e regras de extração da dieta (seção 4), que também servem de especificação para um parser sem IA.
4. Motor de sugestão por dieta (seção 5), com as regras de contenção, kcal fora da dieta e horário.
5. Cardápio semanal e lista de compras (seção 6).

**Pontos de integração naturais no ecossistema:**

- O nutricionista prescreve a dieta direto no app, em vez de o paciente enviar um PDF. A leitura por IA continua útil para quem já tem dieta em papel.
- A dieta prescrita alimenta o motor de sugestão e a lista de compras automaticamente.
- O nutricionista vê o que o paciente escolheu cozinhar na semana (adesão).

O Sazonal Chef continua existindo como aplicativo de receitas avulso para o público geral.
