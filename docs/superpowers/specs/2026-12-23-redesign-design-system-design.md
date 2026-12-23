# Redesign do ControlHS no design system da Health & Safety

Data: 23/12/2026. Situação: **aprovado pelo Erick em 23/12/2026**.

"Minha decisão" marca o que foi preenchido por quem escreveu, para o Erick corrigir se quiser.
O que não tem a marca foi decidido com ele na conversa ou é fato lido no código.

## 1. Intenção

O visual do ControlHS é de antes de a empresa ter um padrão. O Erick quer que ele siga o design
system feito no Claude Design e o que já está no ChamadosHS e no HelpHS, para os sistemas
parecerem uma família só. Junto com o visual, cinco pontos das telas são reorganizados.

### Objetivos

- Mesma casca, cores, fonte, componentes e comportamento do HelpHS e do ChamadosHS, nos temas
  claro e escuro.
- As cinco reorganizações da seção 5.
- Nenhuma função some, exceto a tabela do Dashboard, que repete a tela de Patrimônios.

### Fora do escopo

- API, banco e regras de negócio. Se uma tela parecer exigir mudança na API, parar e perguntar.
- Leitura do código de barras pela câmera do celular.
- Funções novas além das descritas aqui (notificações, troca de senha no menu, etc.).
- Alterar o design system, o HelpHS ou o ChamadosHS.

### O que faria isto dar errado, mesmo funcionando

- Uma função de hoje sumir sem ninguém notar.
- Uma tela meio nova e meio antiga ir para produção.
- Uma terceira variação do padrão: cor, medida ou componente inventado aqui.

## 2. Situação atual

- React 19, Vite 7, Tailwind 3.4, `react-hot-toast`, `lucide-react`, `recharts`. Sem componentes
  básicos compartilhados: cada tela repete cartão, tabela, janela e paginação.
- Cor escrita à mão ou `dark:` em 42 arquivos `.tsx`.
- Ícones do menu, do topo e do login vêm de `img.icons8.com`.
- Entrar no sistema força o tema escuro, pela senha e pela Microsoft (`setDarkModeOnLogin`).
- `window.confirm`, `window.prompt` e `alert` espalhados pelas telas, inclusive em Dashboard,
  Inventários e Cadastros.
- Patrimônios, Transferências, Baixas, Inventários e Cadastros montam o próprio provider de dados dentro da
  página, além do global de `main.tsx` (Baixas só tem o da página). São cópias separadas: o que muda
  numa página não chega às outras. Os filtros padrão por perfil são calculados uma vez, na montagem.
- O `CentralButton` pisca em laço em todas as telas.
- A API já entrega o que as telas novas precisam, inclusive `GET /patrimonios/{id}`, que ainda não
  tem função em `services/controlapi.ts`. Limite conhecido: a baixa não diz quem a solicitou.
- O `npm run dev` aponta para a **API de produção**.

## 3. Abordagens

| Caminho | A favor | Contra |
|---|---|---|
| **Tela por tela, visual e reorganização juntos** (escolhido pelo Erick) | Cada tela é refeita uma vez; etapas pequenas; problema restrito a uma tela | Telas novas e antigas convivem por um tempo |
| Visual em tudo, reorganização depois | Cara nova mais cedo, sem mistura | Telas principais mexidas duas vezes |
| Tudo de uma vez | Ninguém vê o meio do caminho | Muita coisa para conferir junta; difícil achar a causa de um defeito |

## 4. Base

### Tokens e tema

- Copiar para `frontend/src/design-system/` a pasta de mesmo nome do **HelpHS** (`styles.css`,
  `tokens/`, `fonts/`). Ela está à frente do Claude Design: tem as correções de contraste, a paleta
  de gráfico e a fonte servida localmente. Cópia sem edição, com um `VERSION.md` curto dizendo a
  origem e o commit.
- `tailwind.config.js` segue o do HelpHS, inclusive a forma de declarar cor que mantém funcionando
  as classes com opacidade (`bg-action/10`). O plugin `@tailwindcss/typography` de lá não vem.
- As cores antigas (`darkGray`, `mediumGray`, `lightGray`, `accentGray`) ficam até a última etapa,
  para as telas ainda não migradas, e então saem.
- Tema: vale o que a pessoa escolheu. Sem escolha salva, claro. Entrar não muda mais o tema.
  Consequência: quem já usa o sistema tem "escuro" salvo e continua no escuro até trocar.
  *(Minha decisão.)*

### Componentes

- Copiar do HelpHS para `src/components/ui/`, adaptando imports e tirando o que é de chamado: Alert,
  Avatar, Badge (só a base, sem `lib/status` e `lib/prioridade`), Button, Card, Checkbox, FileUpload, Icon, Input, KpiCard, Modal, Pagination, RadioCards,
  Selector, SelectMenu, Spinner, Switch, Table, Tabs, Textarea e Tooltip, mais `lib/utils.ts`.
- Não trazer o que é de chamado (SlaChip, TicketFilters, StatusBadge, PriorityBadge) nem o que lá
  está marcado como obsoleto (Select, FormDropdown, SearchSelect).
- Avisos continuam em `react-hot-toast`, com as cores dos tokens. Não trazer o `sonner`.
  *(Minha decisão: menos uma dependência.)*
- Ícones das telas: `lucide-react`, já instalado. O `Icon` do HelpHS atende o próprio kit.
  *(Minha decisão.)*
- Criar aqui, só com peças do kit:
  - `ConfirmDialog`: substitui todo `window.confirm`.
  - `BarraDeFiltros`: título, contagem, busca, filtros principais, "Mais filtros", ações.
  - `SeloDeStatus`: rótulo e cor de cada situação de patrimônio, transferência, baixa e inventário,
    num lugar só.
  - `DecisaoModal`: aprovar ou rejeitar (seção 5.5).

### Casca

```
┌──────────────┬──────────────────────────────────────────┐
│ logo         │ ☰                      (ES) Nome ▾       │ 64px
│ PRINCIPAL    ├──────────────────────────────────────────┤
│  Dashboard   │                                          │
│  Patrimônios │   conteúdo (só esta área rola)           │
│ MOVIMENTAÇÃO │                                          │
│  Transferên. │                                          │
│  Baixas      │                                          │
│  Inventário  │                                          │
│ ADMINISTRAÇÃO│                                          │
│  Cadastros   │                                          │
│  Log         │  (Log só para Administrador)             │
│ versão       │                                     (HS) │
└──────────────┴──────────────────────────────────────────┘
 256px / 72px recolhida / gaveta no celular
```

- Um menu só, que muda de forma. Hoje são duas listas, em `Sidebar` e `Header`.
- Menu do usuário no topo: nome, perfil, tema e sair. Sem sino: o sistema não tem notificações.
- O `<main>` tem o espaçamento (`p-4 md:p-6`), e cada tela migrada perde o seu. Tela ainda não
  migrada fica numa moldura que anula o espaçamento do `<main>`, para não dobrar.
- Os grupos do menu são *minha decisão*. O rodapé mostra a versão do `package.json`.
- `CentralButton` continua, sem piscar e sem girar.
- Login, volta da Microsoft, acesso negado, página não encontrada, carregando e tela de erro entram
  nesta etapa, no modelo do HelpHS. O botão da Microsoft e o comportamento descrito no `CLAUDE.md`
  (contexts só carregam com token) não mudam.

## 5. As cinco reorganizações

### 5.1 Conferência de inventário

```
← Inventários    Inventário do Administrativo   [Cancelar] [Finalizar]
 48 itens · 31 com resposta  ███████████░░░░░
 [ Ler etiqueta ou buscar por ID, nome ou série ]  [Situação ▾]
┌──────────────────────────────────────────────────────────┐
│ #123  Notebook Dell   SN ABC123                 Pendente  │
│ [Encontrado] [Não encontrado] [Divergência] [Conferido]   │
│ + Observação                                              │
└──────────────────────────────────────────────────────────┘
```

- A etiqueta impressa codifica o ID do bem. A busca passa a aceitar ID **exato**, além de nome e
  número de série por trecho.
- Leitor de código de barras digita o número e manda Enter. No Enter com ID exato, só aquele item
  aparece; ao marcar a situação, a busca limpa e recebe o foco para a próxima leitura. Se o ID não
  está na sessão: "O bem 123 não está neste inventário." *(Minha decisão.)*
- Tocar numa situação grava na hora, enviando só a situação (a API preserva a observação). Se
  falhar, o item volta ao que era e aparece um aviso. Pode ser trocada enquanto a sessão está aberta.
- "Divergência" já abre a observação, sem obrigar. Observação tem o próprio botão Salvar. No fluxo do
  leitor, Divergência **não** avança sozinha: o item fica na tela até salvar a observação ou tocar em
  "Próximo". As outras três situações avançam na hora. *(Minha decisão.)*
- Com filtro de situação ativo, o item recém-marcado continua visível até o filtro ou a busca mudar.
- A situação `pendente` existe na API e não tem rótulo na tela: ganha rótulo e entra no filtro.
- As quatro situações e quem pode conferir continuam como hoje. Botões com pelo menos 44px de altura
  e sem rolagem lateral a 390px de largura.
- Finalizar e cancelar pedem confirmação em janela do sistema. A de finalizar mostra quantos itens
  seguem pendentes, sem impedir.
- Os números do topo (total, encontrados, não encontrados, divergências, conferidos) continuam e
  acompanham cada marcação.

### 5.2 Página do patrimônio

- Rota nova `/patrimonios/:id`, no lugar da janela `PatrimonioDetalhes`. Pode ser aberta por link.
- Topo: nome, ID, situação e as ações que o perfil já tem hoje (editar, etiqueta, excluir).
- Abas: **Dados** (básico, financeiro, localização, datas), **Anexos** e **Histórico**.
- Histórico: transferências e baixas daquele bem em ordem do tempo, mais recente primeiro, com
  situação, pessoas, setores e motivo. A baixa mostra quem aprovou ou rejeitou, não quem pediu,
  porque a API não informa. Montado com `/transferencias/` e `/baixas/`, filtrados pelo
  `patrimonio_id`. Clicar abre o detalhe já existente.
- Criar `getPatrimonio(id)` em `controlapi.ts`. Bem inexistente: mensagem e volta para a lista.
- A página mostra qualquer bem que a API devolva. O filtro por setor ou responsável da lista é
  conveniência da tela, não trava de acesso, e continua assim. *(Minha decisão.)*
- Criar e editar continuam em janela, com os mesmos campos.
- Quem abre o link sem estar logado entra e cai no Dashboard, como hoje. Voltar ao bem exigiria mexer
  no login por senha e no da Microsoft. *(Minha decisão.)*

### 5.3 Dashboard

```
 Olá, Nome.               [Categoria ▾][Setor ▾][Situação ▾][Mais filtros]
 [Total] [Valor total] [Depreciação] [Ativos]
 ┌ Pendências ───────────────────────────────────────────┐
 │ 3 transferências aguardando aprovação              →   │
 │ 1 transferência aguardando efetivação              →   │
 │ 2 baixas aguardando aprovação                      →   │
 └───────────────────────────────────────────────────────┘
 [Valor por categoria]        [Distribuição por setor]
 [Depreciação por categoria]  [Top 10 valor por responsável]
```

- Pendências mostra só o que a pessoa pode resolver, pelas regras atuais (`podeAprovar`,
  `podeEfetivar`). Quem não aprova vê as transferências pendentes em que é responsável de origem ou
  destino, a mesma regra do filtro padrão da lista. Nada pendente: "Nenhuma pendência." Não segue os
  filtros do Dashboard. *(Minha decisão.)*
- Cada linha abre a lista com os filtros vindos no endereço, que valem mais que o padrão do perfil.
  A lista aberta tem de mostrar a mesma quantidade da linha. Exemplo: o Gestor pode efetivar
  transferência de qualquer setor, então esse link abre com setor "Todos".
- Responsável, período de aquisição, filtros personalizados e a busca por bem vão para "Mais filtros".
  A busca fica porque hoje também recorta os números e os gráficos.
- A tabela "Bens Patrimoniais" sai. Para nada se perder, **Patrimônios ganha em "Mais filtros" o
  período de aquisição e os filtros personalizados** (acima de 5 anos, totalmente depreciados, alto
  valor residual), com as mesmas regras. A exportação já existe lá.
- Os quatro gráficos ficam, com a paleta de gráfico dos tokens.
- Pendências lê os mesmos dados das listas (seção 5.6), então muda assim que algo é aprovado.

### 5.4 Listas

Patrimônios, Transferências, Baixas e Inventários usam o mesmo esqueleto:

1. `BarraDeFiltros` compacta. Botões de atualizar e exportar viram secundários; criar é o único
   botão primário.
2. Números de resumo numa faixa baixa, de uma linha no desktop.
3. Tabela do kit, com as colunas e a ordenação de hoje, e paginação em frase.

| Lista | Filtros à vista | Em "Mais filtros" |
|---|---|---|
| Patrimônios | busca, categoria, setor, status | responsável, período de aquisição, personalizados |
| Transferências | busca, status, setor | responsável, patrimônio, período |
| Baixas | busca, status, tipo | patrimônio |
| Inventários | busca, status, tipo | responsável, período |

- "Mais filtros" mostra quantos estão ativos. "Limpar" aparece só quando há filtro.
- **"Limpar" volta ao padrão do perfil em todas as listas.** Hoje isso só vale em Patrimônios e para o
  usuário comum; em Transferências e Baixas, "Limpar" mostra tudo para todos. Gestor continua podendo
  escolher "Todos" no setor. O usuário comum, cujo filtro de responsável é travado, deixa de ver as
  transferências dos outros por esse caminho. *(Minha decisão.)*
- Clicar na linha abre o item: Patrimônios vai para a página do bem; as outras abrem o detalhe em
  janela. O nome é um link ou botão de verdade, para funcionar pelo teclado. Botões de ação na linha
  não disparam a abertura.
- Tela estreita: a tabela rola dentro da própria moldura, nunca a página.

### 5.5 Aprovações

- Uma janela só, `DecisaoModal`, para transferência e baixa, aberta da lista ou do detalhe. Mostra o
  resumo (bem, de/para ou tipo, motivo) e nunca age com um clique só.
- **Aprovar:** observação opcional. Em transferência, mantém "Efetivar automaticamente". Em baixa,
  avisa que o bem passa a constar como baixado.
- **Rejeitar:** motivo obrigatório, mínimo de 10 caracteres. A API já exige isso na transferência; na
  baixa a exigência fica só na tela. *(Minha decisão, para as duas serem iguais.)*
- Baixas passam a poder ser rejeitadas também pela lista.
- **Correção junto:** aprovar e rejeitar baixa aparecem só para Administrador. Hoje o botão aparece
  também para Gerente, e a API recusa.

### 5.6 Dados compartilhados entre as telas

- Cada domínio passa a ter **um** provider só, em `ProvedoresDeDados` (`main.tsx`). Os montados dentro
  de Patrimônios, Transferências, Baixas, Inventários e Cadastros saem, e o `BaixasProvider` sobe.
- Todos seguem a regra do `CLAUDE.md`: carregam só com token e recarregam quando ele muda. O
  `BaixasProvider` hoje não faz isso.
- Os filtros padrão por perfil são recalculados quando o usuário muda, senão ficariam com os valores
  de antes do login. Sair e entrar com outra pessoa não herda filtro nem dado.
- Entrar numa lista pelo menu começa no filtro padrão, como hoje.
- Aprovar, rejeitar, efetivar, excluir ou editar atualiza também os bens, quando os afeta.

## 6. Demais telas

Cadastros (três abas e janelas) e Log de Auditoria não são reorganizados: mesmos campos, colunas e
regras. As abas usam o `Tabs` do kit, e os `alert` de Cadastros viram avisos do sistema.

Saem no fim, por não serem importados em lugar nenhum: `SolicitacaoComprasModal`,
`ModalTrocarSenha`, `ModalObservacoes` e `EmConstrucao`. Conferir de novo antes de apagar.
*(Minha decisão.)*

## 7. Regras de toda tela migrada

- Nenhum hexadecimal, `dark:` ou cor crua do Tailwind (`gray-`, `blue-`...). Exceções: a etiqueta
  desenhada em canvas e os PDFs, que são impressos em papel branco.
- Texto de no mínimo 12px; foco visível pelo teclado; nada piscando além do indicador de carregando.
- Estado vazio e erro em frase completa, com ação quando existe uma.
- Botão é verbo; o par de janela é Cancelar / ação. Sem emoji na interface.
- `window.confirm`, `window.prompt` e `alert` não são usados.
- Nenhum recurso carregado de site externo.

## 8. Etapas

Cada etapa termina com telas inteiras, nunca meia tela, e pode ser publicada sozinha.

1. Base: tokens, kit, casca, login e telas de apoio
2. Conferência de inventário
3. Dados compartilhados (seção 5.6) de Patrimônios, Transferências e Baixas; depois Patrimônios e
   página do bem
4. Transferências e Baixas, com a `DecisaoModal`
5. Dashboard
6. Inventários (lista e janelas), com o provider único dele
7. Cadastros, com o provider único dele, e Log de Auditoria
8. Limpeza: cores antigas, arquivos sem uso, `CLAUDE.md` e README

Enquanto a etapa 4 não chega, a etapa 3 abre os detalhes de transferência e baixa que já existem.

Publicação: só o serviço do front, pelo Easypanel, com o OK do Erick em cada etapa. Para voltar
atrás, publicar o commit anterior.

## 9. Como conferir

- **Inventário antes:** ao começar cada tela, listar o que ela faz hoje (campos, colunas, filtros,
  ações, permissões, estados). No fim, conferir item a item. A lista vai no plano da etapa.
- **Testes (vitest):** kit e componentes novos; busca por ID e fluxo do leitor; gravação que falha e
  volta; histórico do bem; pendências por perfil; regras da `DecisaoModal`; tema preservado ao
  entrar; nenhum provider chama a API sem token; troca de usuário recalcula os filtros padrão; link de
  pendência e lista com a mesma quantidade. Os testes atuais do login continuam passando.
- **Trava:** um teste lê os arquivos já migrados e falha se aparecer algo proibido na seção 7. A lista
  cresce por etapa e, na última, cobre `src/` inteiro.
- **No navegador:** claro e escuro, em 1366px e 390px, com **API simulada e dados fictícios**. Não
  gravar em produção para testar. A conferência em produção depois de publicar é só de leitura,
  salvo o que o Erick fizer ou pedir.
- `npm test` e `npm run build` passando antes de cada publicação.

## 10. Por conta de quem constrói

Divisão interna dos arquivos, nomes não citados aqui, ícone de cada item, textos menores (dentro da
seção 7), como simular a API e detalhes de medida que o kit já resolve.
