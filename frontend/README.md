# ControlHS — interface

Tela do controle de patrimônio da Health & Safety. React 19, TypeScript, Vite e Tailwind 3.4,
servida por nginx. A API fica em [`../backend`](../backend/), e as regras do projeto em
[`../CLAUDE.md`](../CLAUDE.md).

## Rodar

Com Node 22.22, 24.15 ou mais novo (os testes não rodam em versão anterior), dentro desta pasta:

```bash
npm ci
npm run dev:simulado   # http://localhost:5174
```

Abre o sistema com uma API de mentira (`simulado/`), sem falar com servidor nenhum. Os usuários
são `admin`, `gerente`, `gestor` e `usuario`, com qualquer senha; `errada` simula senha errada. O
que se grava fica em memória até reiniciar, e o texto `falha` num campo simula erro da API.

> **Cuidado:** `npm run dev` (porta 5173) usa a **API de produção**. O que se grava é de verdade.

```bash
npm test               # vitest + jsdom
npx tsc -b --noEmit    # tipos: o build não confere
npm run build          # gera dist/
```

## Estrutura

| Pasta | O que tem |
|---|---|
| `src/pages/` | Uma tela por arquivo; os endereços estão em `src/router.tsx` |
| `src/components/` | Janelas e peças das telas; `layout/` é o menu e o topo |
| `src/components/ui/`, `src/design-system/` | Kit e tokens do design system da HS, copiados do HelpHS. **Não se editam aqui** (origem em `src/design-system/VERSION.md`) |
| `src/context/` | Sessão, tema e os dados que várias telas usam |
| `src/hooks/` | Carga de dados, filtros no endereço, gravação de formulário |
| `src/lib/` | Regras sem React: filtro, ordem, contas, datas, Excel, PDF, etiqueta |
| `src/services/controlapi.ts` | Toda chamada à API; põe o token e leva ao login quando a sessão vence |
| `src/types/` | O formato dos dados da API |
| `src/test/` | Ajudantes dos testes e a trava dos padrões visuais |
| `simulado/` | A API de mentira |

## Padrão visual

Cor, fonte e espaçamento vêm dos tokens (`bg-surface`, `text-conteudo`...), que já trocam no tema
escuro. `src/test/padroes.test.ts` reprova, em qualquer arquivo de `src/`, cor fixa, `dark:`,
texto abaixo de 12px, `alert`/`confirm`/`prompt` e recurso de fora. Exceção nova entra na lista
`FORA` de lá, com o motivo.

## Configuração

`VITE_API_URL` troca o endereço da API (padrão: produção). O valor entra no arquivo publicado:
mudar exige novo build, e segredo não pode ir em `VITE_*`.

## Publicar

Manual, pelo Easypanel: `dockerfile` faz o build e serve com `nginx.conf`. Enviar para o GitHub
não publica. Se a API também mudou, ela vai primeiro.
