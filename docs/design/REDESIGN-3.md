# Redesign 3.0 — plano de implementação (dezembro de 2026)

Substitui o "Redesign 2.0" de `docs/REDESIGN.md` onde houver conflito. **É só interface:** não muda regra de negócio, permissão, rota nem banco. As telas continuam fazendo exatamente o que fazem hoje; muda a aparência.

## Fontes da verdade

1. **Este arquivo:** ordem das etapas, tokens e regras.
2. **`docs/design/REFERENCIAS.md`:** descrição de cada tela nova (o que fica onde e por quê).
3. **`docs/design/v3/*.dc.html`:** as telas desenhadas (prévia aprovada pelo dono do produto). São protótipos: leia o HTML e o script para tirar layout, espaçamentos, tamanhos, cores e textos. **Não copie o código**: a implementação usa os componentes do projeto (shadcn/ui + Tailwind). Os dados de exemplo dentro deles (nomes, valores) são fictícios.
4. Os arquivos antigos em `docs/design/*.dc.html` (fora da pasta `v3`) são do Redesign 2.0 e ficam só como histórico.

## Decisões fechadas

- **Fonte:** Manrope (Google Fonts, variável), em tudo. Substitui a Montserrat. Títulos em 700, nunca 900.
- **Cor principal:** verde esmeralda `#00875A`. Substitui o verde-azulado `#17707F`.
- **Visual:** fundo gelo, cartões brancos grandes e arredondados sem borda, botões e filtros em pílula, item ativo do menu preenchido de verde, indicadores com número grande centralizado.
- **Cor de cada dentista** identifica o profissional (agenda, filtros, gráficos) e **nunca** indica situação. Já existe a coluna `professionals.color`; a paleta permitida está abaixo.
- **Modo escuro** continua não exposto na interface (só manter as variáveis coerentes).

## Mapa: tela desenhada → rota existente

| Prévia (`docs/design/v3/`) | Rota | Observação |
| --- | --- | --- |
| `Painel.dc.html` | `/painel` | |
| `Agenda.dc.html`, `AgendaSemana.dc.html`, `AgendaMes.dc.html` | `/agenda` (visões Dia, Semana, Mês) | menu recolhido nessa tela |
| `Atendimentos.dc.html` | `/agenda/sala-de-espera` | fila do dia + janela de receber |
| `Retornos.dc.html` | `/agenda/retornos` | |
| (painel lateral da Agenda, "Lista de espera") | `/agenda/espera` | |
| `Ficha.dc.html` | `/pacientes/[id]` | |
| `ListaPacientes.dc.html` | `/pacientes` | |
| `Orcamentos.dc.html` | `/orcamentos` | |
| `Financeiro.dc.html` | `/financeiro` | |
| `Relatorios.dc.html` | `/relatorios` | |
| `CRM.dc.html` | `/crm` | menu recolhido nessa tela |
| `Conversas.dc.html` | `/whatsapp` | o nome no menu continua "WhatsApp" |
| `Proteses.dc.html` | `/proteses` | |
| `Estoque.dc.html` | `/estoque` | |
| `Configuracoes2.dc.html` | `/configuracoes` (seção de profissionais) | |
| — | `/crc`, `/analitico`, `/documentos`, `/ajuda`, `/novidades`, telas públicas e de login | recebem os tokens e componentes novos, sem redesenho de estrutura |
| `Janela*.dc.html` (6 arquivos) | janelas e gavetas do sistema | padrão de todas as janelas; ver etapa R3.2 |

## Regras para o agente

1. **Uma etapa por vez**, na ordem abaixo. Antes de cada uma: plano curto (arquivos que vai mexer, o que muda, como testar) e **espere aprovação**. Ao terminar: o que foi feito, como ver na tela, o que ficou pendente; atualize `docs/PROGRESS.md`.
2. **Não crie funcionalidade nova.** Se a prévia mostra algo que o sistema não tem (exemplos possíveis: Modo TV, chamada por voz, sugestão de resposta, lembrete automático de retorno, alternância Recepção/Dentista, horários livres calculados na agenda), **não construa**: deixe a área fora da tela e anote em `docs/PROGRESS.md` > "Visto na prévia, fora do escopo". Na dúvida se algo existe, pergunte. **Exceção:** as três mudanças da etapa R3.2a foram pedidas pelo Felipe e devem ser construídas.
3. **A IA continua desligada** (decisão de 17/11/2026): tudo que depende dela só aparece quando a chave existir, como hoje.
4. **Nenhuma cor solta** em componente: só tokens. Os únicos hex permitidos fora do `globals.css` são os de PDFs e da paleta fixa de cor do profissional.
5. Rótulos do menu, rotas e permissões (`managersOnly`, `frontDeskOnly`) **não mudam**.
6. Toda tela mantém estado vazio, carregando e erro. Alvos de toque com no mínimo 44px nos botões principais (36px nos compactos).
7. Contraste: texto normal no mínimo 4,5:1. Os pares de cor abaixo já passam; não clareie os textos.
8. Rode `npm run lint`, `npm run typecheck` e `npm test` antes de dizer que terminou. Nas etapas de tela, rode também os testes Playwright da área e ajuste seletores que dependam de texto ou classe que mudou (sem mudar o que o teste verifica).
9. Commits pequenos, um por etapa, mensagem em português.

## Tokens (etapa R3.1)

Substituir os valores de `:root` em `src/app/globals.css`. Os nomes das variáveis continuam os mesmos, para não quebrar as classes existentes; só os valores mudam, mais as variáveis novas marcadas.

### Superfícies e texto

| Variável | Valor | Uso |
| --- | --- | --- |
| `--background` | `#EDF0F4` | fundo da aplicação (gelo) |
| `--foreground` | `#0D1424` | texto principal |
| `--card`, `--popover` | `#FFFFFF` | cartões, menus, janelas |
| `--card-foreground`, `--popover-foreground` | `#0D1424` | |
| `--secondary`, `--muted` | `#F4F6F9` | áreas rebaixadas dentro de cartão, campos, abas |
| `--secondary-foreground` | `#0D1424` | |
| `--muted-foreground` | `#4C566B` | texto secundário |
| **nova** `--subtle-foreground` | `#636C80` | legendas e metadados (só sobre branco) |
| `--border` | `#E6E9EF` | divisores |
| `--border-soft`, `--track` | `#EEF1F5` | trilhos de barra, divisores leves |
| `--input` | `#D9DEE6` | borda de botão secundário e de campo |

### Ação e situações

| Variável | Valor | Uso |
| --- | --- | --- |
| `--primary`, `--ring` | `#00875A` | botão principal, item ativo, aba ativa, foco, links |
| `--primary-hover` | `#007A51` | |
| `--primary-foreground` | `#FFFFFF` | |
| `--accent` | `#E3F6ED` | fundo de seleção (linha selecionada, item marcado) |
| `--accent-foreground` | `#05603F` | texto sobre `--accent` |
| `--brand-deep` | `#035E40` | fim do degradê, texto verde forte |
| `--brand-highlight` | `#12B886` | logo, ponto "ao vivo", início de degradê |
| `--success` / `--success-soft` | `#067A4E` / `#E3F6ED` | pago, confirmado, realizado |
| **nova** `--info` / `--info-soft` / `--info-foreground` | `#2563EB` / `#E8EFFF` / `#1D4ED8` | em atendimento, dente em andamento |
| `--warning` / `--warning-soft` | `#B45309` / `#FFF3E6` | a confirmar, esperando, pendente (texto) |
| **nova** `--warning-strong` | `#E07B1A` | borda tracejada, ponto e barra de "a confirmar" |
| `--destructive` / `--destructive-soft` | `#B91C3B` / `#FFEEF0` | falta, alergia, atraso (texto) |
| **nova** `--destructive-strong` | `#E02D44` | linha do "agora", ponto e barra de erro |

### Tons de apoio (etiquetas, ícones, avatares)

| Variável | Fundo | Texto (`-foreground`) |
| --- | --- | --- |
| `--tint-mint` | `#E3F6ED` | `#05603F` |
| `--tint-sky` | `#E8EFFF` | `#1D4ED8` |
| `--tint-lilac` | `#F1EBFF` | `#5B21B6` |
| `--tint-peach` | `#FFF1D6` | `#8A5300` |
| `--tint-rose` | `#FCE7F3` | `#9D174D` |

Origem do contato: `--source-instagram` `#9D174D` / `-soft` `#FCE7F3`; `--source-google` `#1D4ED8` / `-soft` `#E8EFFF`.

Gráficos: `--chart-1` `#00875A`, `--chart-2` `#12B886`, `--chart-3` `#5B21B6`, `--chart-4` `#E07B1A`, `--chart-5` `#636C80`.

Odontograma: `--tooth-restored` (realizado) `#00875A`; `--tooth-planned` (planejado) `#E07B1A`; `--tooth-caries` (observar) `#E02D44`; em andamento usa `--info`. As demais condições mantêm as cores atuais.

Menu lateral: `--sidebar` `#FFFFFF`, `--sidebar-foreground` `#4C566B`, `--sidebar-primary` `#00875A`, `--sidebar-primary-foreground` `#FFFFFF`, `--sidebar-accent` `#F4F6F9`, `--sidebar-accent-foreground` `#0D1424`, `--sidebar-border` `transparent`, `--sidebar-ring` `#00875A`.

### Situação da consulta (um mapa só, usado em agenda, etiquetas e listas)

| Situação | Fundo | Texto | Borda |
| --- | --- | --- | --- |
| Concluída | `--muted` | `--muted-foreground` | — |
| Em atendimento | `--info-soft` | `--info-foreground` | 2px `--info` |
| Na clínica (chegou) | `--tint-lilac` | `--tint-lilac-foreground` | — |
| Confirmada | `--accent` | `--accent-foreground` | — |
| A confirmar | `--warning-soft` | `--warning` | 1px tracejada `--warning-strong` |
| Faltou | `--destructive-soft` | `--destructive` | — |
| Bloqueio (almoço, curso) | listras `--muted`/branco | `--muted-foreground` | 1px tracejada `--input` |

Centralize isso num só lugar (por exemplo `src/features/.../appointment-status.ts` ou no `status-badge.tsx`), usado por todas as telas.

### Cor do profissional (paleta fixa)

Verde `#00875A`, Azul `#2563EB`, Violeta `#6D28D9`, Rosa `#DB2777`, Âmbar `#D97706`, Ciano `#0891B2`. Para o fundo claro e o texto de cada uma, use uma tabela fixa (por exemplo verde → `#E3F6ED`/`#05603F`, azul → `#E8EFFF`/`#1D4ED8`, violeta → `#F1EBFF`/`#5B21B6`, rosa → `#FCE7F3`/`#9D174D`, âmbar → `#FFF1D6`/`#8A5300`, ciano → `#E0F5FA`/`#0E6377`). Cores antigas salvas no banco que não estejam na paleta: mostre a mais próxima, sem migrar dados.

### Forma

- **Fonte:** `Manrope` via `next/font/google` em `src/app/layout.tsx` (variável `--font-sans`, `display: "swap"`). Números tabulares continuam como hoje.
- **Títulos:** trocar `font-black` (900) por `font-bold` (700) ou `font-extrabold` (800). Utilitários: `type-display` 30px/700/`-0.035em`; `type-title` 17px/700/`-0.015em`; `type-section` 15px/700; `type-label` 11px/700/`0.08em`/maiúsculas; `type-kpi` 32px/700/`-0.04em`.
- **Raios:** `--radius` 0.75rem (controles 12px); `--radius-card` 1.5rem (cartões 24px); blocos dentro de cartão 16–20px; etiquetas e filtros de lista em pílula (`rounded-full`); botões, controle segmentado e chips da agenda com 12px (`rounded-lg`, 10px nos pequenos) desde 11/12/2026.
- **Sombras:** `--shadow-card` `0 1px 2px rgb(13 20 36 / 0.03), 0 10px 28px -16px rgb(13 20 36 / 0.14)` (cartão **sem borda**); `--shadow-primary` `0 10px 22px -12px rgb(0 135 90 / 0.55)`.
- **`bg-hero`:** `linear-gradient(150deg, #00915F 0%, #035E40 100%)`, texto branco. No máximo um por tela.
- `themeColor` em `layout.tsx`: `#035E40`.

## Etapas

### R3.0 — Documentação (sem código)
Atualizar `CLAUDE.md` (seção "Visual": Manrope, esmeralda, apontar para este arquivo), `DESIGN.md` (tokens e regras novas; a Parte 6 passa a ser este redesign) e `docs/REDESIGN.md` (nota no topo: "Redesign 3.0 em `docs/design/REDESIGN-3.md`"). Pronto quando os três não contradizem este plano.

### R3.1 — Fundação
Fonte, tokens, utilitários, raios e sombras (seção "Tokens"). Trocar `font-black`. Atualizar `/dev/componentes`. Nenhuma tela muda de estrutura: o sistema inteiro troca de cor e de fonte de uma vez. Pronto quando lint, typecheck, testes e Playwright passam e `/dev/componentes` mostra tudo no visual novo.

### R3.2 — Componentes base
`Button` (pílula; primário verde com `shadow-primary`; secundário branco com borda `--input`; fantasma; tamanhos 44px e 36px), `Card` (24px, sem borda, `shadow-card`), `Badge` e `StatusBadge` (pílulas pelo mapa de situação), `Input`, `Select`, `Textarea` (fundo `--muted`, raio 12px), `SegmentedControl` e `TabNav` (pílulas; ativo preto `--foreground` com texto branco nos filtros, ou sublinhado verde nas abas de ficha), `Table` (cabeçalho rebaixado em maiúsculas pequenas, linhas com divisor fino), `KpiStrip` → cartões de indicador (ícone num quadrado branco de 46px, rótulo, número de 32px, linha de apoio, variação em pílula no canto, brilho suave da cor no topo), `EmptyState`.
- **Janelas e gavetas** (`Dialog`, `Sheet`, `form-dialog.tsx`) seguindo `docs/design/v3/Janela*.dc.html`: fundo escurecido; janela branca com raio 28px e sombra grande; cabeçalho com título de 21px, uma linha de explicação e botão de fechar redondo; campos com rótulo em cima e fundo rebaixado (o campo em foco fica branco com borda verde); escolhas curtas em pílula (selecionada preta) ou em controle segmentado; rodapé com Cancelar (sem borda), ação secundária (contorno) e ação principal (verde), e o atalho Ctrl+Enter quando já existir. Janelas grandes (Nova consulta, Novo orçamento) têm uma coluna de resumo à direita em fundo rebaixado com os botões. Gaveta (Novo paciente) entra pela direita com 12px de margem e rodapé fixo. Confirmação: ícone num quadrado colorido, pergunta como título, explicação do que acontece e dois botões; ação que apaga de vez em vermelho, ação reversível (inativar) em preto.
- **Horário na Nova consulta e no Novo compromisso** (`JanelaNovaConsulta` e `JanelaNovoCompromisso`): é a grade de 15 em 15 min que já existe (`agenda/components/slot-picker.tsx`), só com o visual novo. Manhã e Tarde em 8 colunas; horário livre com borda, ocupado apagado e riscado, início e fim em verde cheio, o meio em verde claro; embaixo, "Das 09:00 às 10:15 · 1h15" e "Mostrar fora do expediente". A aba Compromisso usa a mesma grade e leva "Bloqueia a agenda?" para o resumo. O que muda de comportamento nesta janela está na R3.2a.
- As janelas mantêm todos os campos e botões que existem hoje, mesmo quando a prévia mostra menos (ex.: "Salvar e criar outro" no Novo paciente; a seção Endereço, que não foi desenhada, segue no mesmo estilo das outras). As horas livres por dia e o aviso de consulta marcada ao inativar são construídos na R3.2a.
Pronto quando `/dev/componentes` mostra todos e nenhuma tela quebrou.

### R3.2a — Três mudanças pedidas pelo Felipe (comportamento)
Exceção à regra 2: estas três **devem ser construídas**. Plano aprovado antes, como nas outras etapas. Não dependem do visual novo: podem ser feitas antes da R3.1, no visual atual, e ganham o visual na R3.2.

1. **Nova consulta sem duração pré-definida.** Sai o campo Duração de `agenda/components/appointment-form.tsx`. A consulta vai do início ao fim marcados na grade de 15 em 15 min (`slot-picker.tsx`: 1º clique é o início, 2º é o fim) e a duração só aparece calculada ("Das 09:00 às 10:15 · 1h15"). Com só o início marcado, o resumo pede o fim e "Agendar consulta" fica desabilitado. A soma das durações dos procedimentos deixa de mexer no horário. Ao editar uma consulta, a grade abre com o início e o fim dela. Vale só para esta janela: o agendamento online (duração do tipo de consulta) e o arrastar na agenda (mantém a duração) continuam como estão.
2. **Horas livres por dia na Nova consulta** (`JanelaNovaConsulta`, faixa "Data"). Acima da grade, os dias da semana da data escolhida (segunda a sábado; domingo só se o dentista tiver expediente no domingo), com setas para a semana anterior e a próxima; o campo de data continua para pular para longe. Cada dia mostra o tempo livre do dentista escolhido: "5h30 livres", "1h livre", "45 min livres"; sem tempo livre, "lotado" (bloco tracejado, ainda clicável); sem expediente, "sem expediente" (apagado, não clicável). A conta é a mesma da grade: expediente do profissional na unidade, menos consultas (exceto canceladas e faltas) e bloqueios (`kind = 'block'`; evento não ocupa), sem o que já passou hoje, em quartos de hora; a consulta sendo editada conta como livre. Fazer como função pura em `agenda/free-slots.ts` (ex.: `freeMinutesByDay`) e uma action que busca a semana inteira com uma consulta por tabela (não seis chamadas de `loadFreeSlots`). Trocar de dentista ou de semana recalcula. Testes da função: dia lotado, sem expediente, bloqueio, evento que não ocupa, hoje sem o que já passou.
3. **Aviso de consulta marcada ao inativar paciente** (`JanelaConfirmar`). No diálogo de inativar (`patients/components/archive-button.tsx`), buscar as consultas do paciente que ainda vão acontecer (de agora em diante, não canceladas, sem falta e não concluídas). Se houver, mostrar o aviso cinza da prévia: "Tem 1 consulta marcada: 17/12 às 09:00 com o Dr. Bruno. Confira a agenda antes de inativar."; com várias, "Tem 3 consultas marcadas; a próxima é 17/12 às 09:00 com o Dr. Bruno.". Só avisa: não impede a inativação e não desmarca nada. Reativar não mostra aviso.

Pronto quando: lint, typecheck e testes passam; e2e da Nova consulta (agendar marcando início e fim; Agendar desabilitado sem o fim; horas livres da semana batendo com a grade) e do inativar com e sem consulta marcada; `docs/PROGRESS.md` atualizado.

### R3.3 — Estrutura do app
- **Menu lateral flutuante** (`sidebar.tsx`): cartão branco de 232px com 12px de margem da janela e raio 22px; de cima para baixo: marca, seletor de clínica e unidade (já existe), busca ⌘K (já existe o `CommandMenu`), grupos do `nav-items.ts`, rodapé com notificações e menu do usuário. Item com 36px; **ativo preenchido de verde** com texto branco; contadores em pílula âmbar.
- **Modo recolhido** (72px, só ícones com tooltip), com botão de recolher e expandir. A escolha fica salva por usuário (cookie ou localStorage). **Agenda e CRM abrem recolhidos.**
- `main`: tirar o `max-w-6xl` onde a prévia usa a largura toda; padding 18–22px.
- **Cabeçalho de página** (`page-header.tsx`): título de 30px, uma linha de resumo com números do dia (com trechos em verde ou laranja quando fizer sentido) e ações à direita, que descem no celular.
- `MobileNav` no mesmo visual.
Pronto quando todas as rotas abrem no shell novo, nos dois modos do menu e em 390px.

### R3.4 — Agenda (dia, semana, mês)
Seguir `Agenda.dc.html`, `AgendaSemana.dc.html` e `AgendaMes.dc.html` e a seção "Agenda" do `REFERENCIAS.md`:
- Cabeçalho numa linha (título e data, Hoje com setas, Dia/Semana/Mês, busca, Bloquear horário, Nova consulta) e linha de filtros (chips de dentista com as iniciais na cor do profissional; chips de situação com contagem, que servem de legenda).
- **Dia:** uma coluna por profissional com iniciais, nome, especialidade, cadeira, total e barra de ocupação; linhas de hora e meia hora; o que já passou levemente sombreado; **linha do "agora"** em `--destructive-strong`; blocos pela tabela de situação (até 45 min: só horário e nome; 30 min: uma linha só); bloqueios listrados; fora do expediente em listras claras. Painel lateral de 300px: consulta selecionada, minicalendário e lista de espera (dados de `/agenda/espera`).
- **Semana:** um profissional por vez (chips viram seleção única), segunda a sábado; hoje com fundo verde claro.
- **Mês:** a clínica inteira; por dia, total de consultas, uma barrinha de ocupação por profissional e uma etiqueta (faltas no passado, a confirmar no futuro, feriado).
Só use dados que a agenda já tem; o que não existir vai para "fora do escopo".

### R3.5 — Painel do dia e sala de espera
`/painel` segundo `Painel.dc.html` (indicadores, sala de espera ao vivo, próximas de hoje, caixa, falta confirmar, tarefas da recepção — só os blocos que já têm dados). `/agenda/sala-de-espera` segundo `Atendimentos.dc.html` (fila por situação com ações na linha; a janela "Receber pela consulta" usa o fluxo de cobrança que já existe).

### R3.6 — Ficha do paciente
`/pacientes/[id]` segundo `Ficha.dc.html`: painel único com cabeçalho, abas com ícone e sublinhado verde, 4 números, odontograma (manter toda a lógica atual de faces e condições; o desenho em arcadas é opcional e só entra se não quebrar o que existe), plano de tratamento com barra de progresso, coluna lateral (próxima consulta em `bg-hero`, anamnese, notas, retorno) e barra fixa de atendimento quando houver atendimento em andamento.

### R3.7 — Pacientes e Orçamentos
`/pacientes` segundo `ListaPacientes.dc.html` (grupos em pílula, tabela, ficha rápida à direita) e `/orcamentos` segundo `Orcamentos.dc.html` (lista à esquerda, orçamento como documento à direita).

### R3.8 — Financeiro e Relatórios
`/financeiro` segundo `Financeiro.dc.html` e `/relatorios` segundo `Relatorios.dc.html`.

### R3.9 — CRM, WhatsApp e Retornos
`/crm` (`CRM.dc.html`), `/whatsapp` (`Conversas.dc.html`) e `/agenda/retornos` (`Retornos.dc.html`). `/crc` recebe só o visual base.

### R3.10 — Próteses, Estoque e Configurações
`/proteses`, `/estoque` e a seção de profissionais de `/configuracoes` (escolha de cor pela paleta fixa, usando `professionals.color`).

### R3.11 — Revisão final
Procurar cores soltas e `font-black` restantes; conferir contraste; todas as telas em 390px e 1440px; estados vazio, carregando e erro; suíte Playwright completa; atualizar `DESIGN.md` com o que ficou de fato no código.
