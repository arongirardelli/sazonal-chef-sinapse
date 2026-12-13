# Funções e ferramentas: onde está cada parte

As regras de negócio estão na [documentação técnica](DOCUMENTACAO_TECNICA.md). Este
arquivo mostra em que lugar do código cada uma vive.

## Funcionalidades

| Funcionalidade | Tela (`app/src/pages/`) | Lógica |
|---|---|---|
| Leitura da dieta | `DietPage.tsx` | `services/dietService.ts` e `funcoes-servidor/parse-diet/` |
| Sugestão por dieta | `DietPage.tsx` | SQL em `banco/`, função `suggest_recipes_for_diet_meal` |
| Cardápio semanal | `MenuPage.tsx` | `services/menuService.ts` |
| Lista de compras | `ShoppingList.tsx` | `lib/shoppingListBuilder.ts`, `lib/unitConverter.ts`, `lib/ingredientData.ts` |
| Catálogo e busca | `HomePage.tsx`, `Categories.tsx`, `RecipeCatalog.tsx` | `lib/foodSearch.ts`, `services/menuService.ts` |
| Receita e ajuste de porção | `RecipePage.tsx` | `lib/portionScaling.ts`, `lib/smartScaling.ts` |
| Receitas salvas | `Saved.tsx` | `hooks/useSavedRecipes.ts` |
| Coleções de parceiros | `CollectionPage.tsx` | `services/collectionService.ts` |
| Pontos e níveis | `Profile.tsx` | `services/gamificationService.ts` |
| Português e espanhol | todas, com prefixo `/es` | `i18n/`, `services/recipeLocalization.ts`, `lib/ingredientLocale.ts` |
| Uso offline e instalação | todas | `public/sw.js`, `hooks/usePWA.ts`, `hooks/useOffline.ts`, `lib/queryCache.ts` |
| Notificações | `NotificationSettings.tsx` | `hooks/usePushNotifications.ts` |
| Login e acesso | `LoginPage.tsx`, `RegisterPage.tsx` | `contexts/AuthContext.tsx`, `config/access.ts`, `components/ProtectedRoute.tsx` |

As rotas ficam em `app/src/main.tsx`.

## Funções de servidor (`funcoes-servidor/`)

| Função | O que faz |
|---|---|
| `parse-diet` | Recebe a foto ou o PDF da dieta, extrai refeições e alimentos com IA e valida. Não guarda o arquivo |
| `save-push-subscription` | Registra o aparelho do usuário para receber notificações |
| `remove-push-subscription` | Remove esse registro |
| `send-notifications` | Escolhe a mensagem conforme a preferência de cada usuário |
| `web-push` | Entrega a notificação ao navegador |
| `set-password` | Define a senha do usuário autenticado |

Ao reaproveitar `send-notifications` e `web-push`, exijam autenticação na chamada: elas
disparam mensagens para usuários e só devem ser acionadas pelo próprio servidor.

## Motor de sugestão (`banco/`)

Os arquivos estão em ordem cronológica, e os mais novos substituem funções dos anteriores.
**Vale sempre a última versão de cada função.** Para entender o raciocínio, leia a seção 5
da documentação técnica antes do SQL.

## Ferramentas de receitas (`ferramentas/`)

| Arquivo | O que faz |
|---|---|
| `lib/nutrientes.mjs` | Calorias por 100 g de cada grupo e conversão para gramas |
| `lib/taco.mjs` | Calorias por alimento específico (TACO, TBCA, USDA) |
| `lib/validarReceita.mjs` | Reprova receita com caloria divergente, cocção insegura, proporção errada ou ingrediente sem uso |
| `lib/validarEstiloReceita.mjs` | Cobra o padrão de escrita |
| `lib/normalizarIngredienteCalorias.mjs` | Padroniza o ingrediente antes do cálculo |
| `seed-lote.mjs` | Valida e publica receitas em lote |
| `auditar-padrao-editorial.mjs` | Confere o padrão de escrita |
| `exemplo-receitas.json` | Três receitas no formato de publicação |

## Regras que não podem ser quebradas

1. **Nunca estimar valor nutricional.** Toda caloria é calculada pelos ingredientes.
2. **Nunca trocar um alimento prescrito por outro.** A escolha é do nutricionista.
3. Uma receita só entra se todos os alimentos principais estiverem autorizados na refeição.
4. O que fica fora da dieta (tempero, molho) soma no máximo 50 kcal por porção e aparece para o usuário.
5. O arquivo da dieta nunca é guardado, só a estrutura extraída.
6. Dica do chef segue o formato `Título Curto: explicação`.
