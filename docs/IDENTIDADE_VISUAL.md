# Identidade visual

Arquivos em `identidade-visual/`. Os tokens de cor prontos para uso estão em
`identidade-visual/tokens.css`.

## Logo

| Arquivo | Uso |
|---|---|
| `logo/logo-sazonal-chef.webp` | Logo usada no app (`components/Logo.tsx`) |
| `logo/logo-sem-fundo.png` | Versão com fundo transparente |
| `logo/og-image.png` | Imagem de compartilhamento |
| `icones-app/icon-512x512.png`, `icon-192x192.png` | Ícone do aplicativo |
| `icones-app/icon-512x512-maskable.png` | Ícone adaptável do Android |

## Fontes

| Fonte | Uso | Pesos |
|---|---|---|
| Nunito | Texto, botões e interface | 400, 500, 600, 700, 800 |
| Cormorant Garamond | Títulos | 600, 700 |

As duas vêm do Google Fonts.

## Cores

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--sc-bg` | `#F6F1E7` | `#101713` | Fundo |
| `--sc-surface` | `#FFFDF8` | `#19231D` | Cartões |
| `--sc-surface-strong` | `#FFFFFF` | `#202D25` | Cartões em destaque |
| `--sc-forest` | `#173D2A` | `#E8F3E9` | Títulos e marca |
| `--sc-green` | `#265C3C` | `#7FB889` | Ação principal |
| `--sc-green-soft` | `#E4EEE5` | `#263A2E` | Fundos de destaque |
| `--sc-terracotta` | `#A8582B` | `#E0A06B` | Acento quente |
| `--sc-amber` | `#E7A45B` | `#F0B874` | Destaques e selos |
| `--sc-cream` | `#F1E3CC` | `#2B382F` | Fundos secundários |
| `--sc-text` | `#1E2B22` | `#F7F2E8` | Texto |
| `--sc-muted` | `#667267` | `#B9C4BA` | Texto secundário |
| `--sc-border` | `#E5DDCF` | `#314137` | Bordas |

Partes mais antigas do código ainda usam cores fixas fora dos tokens, como `#2C5530`
(verde), `#CD853F` (âmbar) e `#8B4513` (marrom). Em telas novas, usem os tokens.

## Forma

- Cantos de 14, 20 e 28 px (`--sc-radius-sm`, `-md`, `-lg`); filtros em formato de pílula.
- Sombras suaves esverdeadas (`--sc-shadow-sm`, `-md`, `-lg`).
- Fundo com dois brilhos suaves, âmbar no canto superior esquerdo e verde à direita.
- Navegação inferior fixa com cinco itens: início, categorias, cardápio, salvos e perfil.

## Ícones

- Interface: biblioteca `lucide-react`.
- `icones-dieta/`: ícones 3D de macros e ajustes de preparo da tela de dieta.
- `medalhas/level-badges-3d.webp`: as 14 medalhas de nível numa imagem só, 7 por linha. O
  recorte está em `app/src/components/BadgeLevelIcon.tsx`.
- `icones-app/profile-*.webp`: ícones do perfil, também agrupados por imagem.

## Componentes de referência

Em `app/src/components/`: `RecipeCard`, `RecipeModal`, `RecipeMacros`, `BottomNav`,
`SectionHeader`, `DietTag`, `GamificationCard` e `diet/DietVisuals`.
