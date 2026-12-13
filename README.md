# Sazonal Chef: material para o ecossistema

Material de referência para entender como o Sazonal Chef funciona e reaproveitar
a estrutura dele no ecossistema. Não é o repositório de produção: mudanças feitas
aqui não afetam o aplicativo que está no ar.

O Sazonal Chef lê a dieta prescrita pelo nutricionista (foto ou PDF), sugere receitas
só com os alimentos autorizados em cada refeição, monta o cardápio da semana e gera a
lista de compras.

## Por onde começar

1. [Documentação técnica](docs/DOCUMENTACAO_TECNICA.md): o que cada funcionalidade faz,
   como funciona por dentro e as regras que não podem ser quebradas. **Leia primeiro.**
   A seção 13 diz o que levar para o ecossistema.
2. [Funções e ferramentas](docs/FUNCOES_E_FERRAMENTAS.md): onde está cada parte no código.
3. [Banco de dados](docs/BANCO_DE_DADOS.md): tabelas, campos e funções SQL.
4. [Identidade visual](docs/IDENTIDADE_VISUAL.md): cores, fontes, logo e ícones.
5. [Mapa de alimentos](docs/MAPA_ALIASES_ALIMENTOS.md): como nomes de alimentos viram grupos.

## Pastas

| Pasta | Conteúdo |
|---|---|
| `docs/` | Documentação |
| `app/` | Cópia da interface: React 19, TypeScript, Vite, Tailwind 4 |
| `funcoes-servidor/` | Funções de servidor em Deno: leitura da dieta, notificações, senha |
| `banco/` | SQL do motor de sugestão, tabelas nutricionais e medidas caseiras |
| `ferramentas/` | Cálculo nutricional, validação e publicação de receitas |
| `identidade-visual/` | Logo, ícones, medalhas e tokens de cor |

## O que não está aqui

Chaves e credenciais, dados de usuários, pagamentos e webhooks, páginas de venda, e-mails
de marketing e o acervo completo de receitas. Há três receitas de exemplo em
`ferramentas/exemplo-receitas.json`. Os links de checkout no código são fictícios.

## Abrir a interface (opcional)

```bash
cd app
cp .env.example .env     # preencher com um Supabase de teste
npm ci --legacy-peer-deps
npm run dev              # http://localhost:5174
```

Sem um banco com as tabelas, só as telas públicas (login, cadastro, termos) têm conteúdo.
