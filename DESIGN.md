---
name: Arcada
version: Redesign 3.0 (dezembro de 2026)
colors:
  fundo: "#EDF0F4"
  superficie: "#FFFFFF"
  rebaixo: "#F4F6F9"
  tinta: "#0D1424"
  tinta-2: "#4C566B"
  tinta-3: "#636C80"
  linha: "#E6E9EF"
  linha-suave: "#EEF1F5"
  linha-campo: "#D9DEE6"
  acao: "#00875A"
  acao-hover: "#007A51"
  acao-suave: "#E3F6ED"
  acao-texto: "#05603F"
  marca-escura: "#035E40"
  marca-clara: "#12B886"
  ok: "#067A4E"
  info: "#2563EB"
  alerta: "#B45309"
  alerta-forte: "#E07B1A"
  erro: "#B91C3B"
  erro-forte: "#E02D44"
  dark-fundo: "#0A0E12"
  dark-superficie: "#12181D"
  dark-tinta: "#EEF2F5"
type:
  familia: Manrope
  titulo: 700
  display: 30px
  kpi: 32px
radius:
  controle: 12px
  bloco: 16-20px
  cartao: 24px
  pilula: 999px
---

# Design System: Arcada

Arcada é um SaaS de gestão para clínicas odontológicas (agenda, pacientes,
prontuário, orçamento, financeiro, CRM). Este arquivo descreve o **Redesign
3.0**, aprovado pelo dono do produto em dezembro de 2026. Ele vale para tudo o
que for desenhado ou mexido daqui pra frente.

> **Situação do código (dez/2026):** as etapas R3.0 a R3.11 foram aplicadas. Os
> tokens estão em `src/app/globals.css`; o mapa de situação da consulta em
> `src/features/agenda/status-style.ts`; a paleta do profissional em
> `src/lib/professional-colors.ts`; a moldura (menu flutuante e recolhido) em
> `src/components/layout/sidebar.tsx`. O que a prévia mostra e o sistema não tem
> está em `docs/PROGRESS.md` > "Visto na prévia, fora do escopo".

Fontes, em ordem:

1. `docs/design/REDESIGN-3.md`: etapas, tokens exatos e regras do agente.
2. `docs/design/REFERENCIAS.md`: o que fica onde em cada tela e por quê.
3. `docs/design/v3/*.dc.html`: as telas desenhadas (protótipos; dados fictícios;
   não copiar o código).
4. Regras do produto: `CLAUDE.md`. Histórico do 2.0: `docs/REDESIGN.md`.

## 1. Atmosfera

- **Material:** mesa clínica clara. Fundo gelo, cartões brancos grandes e bem
  arredondados flutuando sobre ele, menu lateral também em cartão branco.
- **Luz:** sombra macia e longa (`shadow-card`), **sem borda** no cartão. A
  separação vem da sombra e do contraste gelo/branco.
- **Cor de ação:** uma só, verde esmeralda `#00875A`. Botão principal, item ativo
  do menu (preenchido), aba ativa, foco, link.
- **Voz da letra:** Manrope em tudo. Títulos em 700 com tracking negativo
  (firmes, sem o peso 900 do 2.0); texto em 400–600.

Para quem: recepção, dentista e gestão de clínica pequena ou média, quase sempre
no computador da recepção (1280–1920px), às vezes no celular entre um paciente e
outro. Pressa alta; desconfiança de perder dado ou errar dinheiro. O sistema tem
de parecer firme e calmo.

Referência: o visual segue de perto o Pulso (sistema de clínica open source,
licença MIT), por decisão do dono do produto (`REFERENCIAS.md`). O que é do
Arcada: a cor esmeralda, o nome, o símbolo e o conteúdo odontológico
(odontograma, plano de tratamento, cadeiras). Código aproveitado do Pulso mantém
o aviso de licença MIT no arquivo.

Travas:

- Sem vidro escuro, sem neon, sem roxo-azul como cor de marca.
- Pastel (`tint-*`) só em detalhe: quadrado de ícone, etiqueta, avatar. Nunca no
  fundo de um cartão inteiro.
- No máximo **um** destaque com degradê (`bg-hero`) por tela, no número mais
  importante.
- Nada de emoji na interface.
- A **cor do dentista** identifica o profissional (agenda, filtros, gráficos) e
  **nunca** indica situação. Situação tem o seu próprio mapa (Parte 2).

Temas: claro é o único exposto. O escuro não aparece na interface; as variáveis
`.dark` só ficam coerentes (fundo `#0A0E12`, cartão `#12181D`, rebaixo `#192127`,
tinta `#EEF2F5` / `#B0BAC4` / `#8893A0`, ação `#10B981`).

## 2. Cores e papéis

Use sempre o token (classe do Tailwind ou `var(--…)`), nunca o hex solto. Os
nomes das variáveis são os mesmos do 2.0; mudam os valores, mais as novas
marcadas.

### Superfícies e texto

| Token | Valor | Papel |
|---|---|---|
| `--background` | `#EDF0F4` | fundo da aplicação (gelo) |
| `--card` / `--popover` | `#FFFFFF` | cartão, menu, janela |
| `--muted` / `--secondary` | `#F4F6F9` | rebaixo: bloco dentro de cartão, campo, abas |
| `--foreground` | `#0D1424` | tinta 1: título, dado |
| `--muted-foreground` | `#4C566B` | tinta 2: texto secundário |
| **novo** `--subtle-foreground` | `#636C80` | tinta 3: legenda e metadado (só sobre branco) |
| `--border` | `#E6E9EF` | divisor |
| `--border-soft` / `--track` | `#EEF1F5` | divisor leve, trilho de barra |
| `--input` | `#D9DEE6` | borda de botão secundário e de campo |

### Ação e situações

| Token | Valor | Papel |
|---|---|---|
| `--primary` / `--ring` | `#00875A` | ação, item ativo, aba ativa, foco, link |
| `--primary-hover` | `#007A51` | |
| `--primary-foreground` | `#FFFFFF` | |
| `--accent` / `--accent-foreground` | `#E3F6ED` / `#05603F` | seleção (linha selecionada, item marcado) |
| `--brand-deep` | `#035E40` | fim do degradê, verde forte, `themeColor` |
| `--brand-highlight` | `#12B886` | logo, ponto "ao vivo", início de degradê |
| `--success` / `-soft` | `#067A4E` / `#E3F6ED` | pago, confirmado, realizado |
| **novo** `--info` / `-soft` / `-foreground` | `#2563EB` / `#E8EFFF` / `#1D4ED8` | em atendimento, dente em andamento |
| `--warning` / `-soft` | `#B45309` / `#FFF3E6` | a confirmar, esperando, pendente (texto) |
| **novo** `--warning-strong` | `#E07B1A` | borda tracejada, ponto e barra de "a confirmar" |
| `--destructive` / `-soft` | `#B91C3B` / `#FFEEF0` | falta, alergia, atraso (texto) |
| **novo** `--destructive-strong` | `#E02D44` | linha do "agora", ponto e barra de erro |

### Situação da consulta (um mapa só)

Centralizado em `src/features/agenda/status-style.ts` (`APPOINTMENT_STATUS_STYLE`
e `BLOCK_STYLE`) e usado pela agenda (blocos e chips de situação), pela etiqueta
`AppointmentStatusBadge` e pelas listas do painel e da sala de espera. Na agenda,
a barra fina à esquerda do bloco é a cor do profissional (identidade).

| Situação | Fundo | Texto | Borda |
|---|---|---|---|
| Concluída | `--muted` | `--muted-foreground` | — |
| Em atendimento | `--info-soft` | `--info-foreground` | 2px `--info` |
| Na clínica (chegou) | `--tint-lilac` | `--tint-lilac-foreground` | — |
| Confirmada | `--accent` | `--accent-foreground` | — |
| A confirmar | `--warning-soft` | `--warning` | 1px tracejada `--warning-strong` |
| Faltou | `--destructive-soft` | `--destructive` | — |
| Bloqueio (almoço, curso) | listras `--muted`/branco | `--muted-foreground` | 1px tracejada `--input` |

### Cores de entidade (sempre com o nome escrito)

| Família | Valores | Uso |
|---|---|---|
| Tons pastel | `tint-mint` `#E3F6ED`/`#05603F`, `tint-sky` `#E8EFFF`/`#1D4ED8`, `tint-lilac` `#F1EBFF`/`#5B21B6`, `tint-peach` `#FFF1D6`/`#8A5300`, `tint-rose` `#FCE7F3`/`#9D174D` | quadrado de ícone, etiqueta, avatar |
| Origem do contato | `source-instagram` `#9D174D`/`#FCE7F3`, `source-google` `#1D4ED8`/`#E8EFFF` | pílula da origem no CRM |
| Gráfico | `chart-1` `#00875A`, `-2` `#12B886`, `-3` `#5B21B6`, `-4` `#E07B1A`, `-5` `#636C80` | séries; a primeira é a ação |
| Odontograma | realizado `#00875A`, planejado `#E07B1A`, observar `#E02D44`, em andamento `--info`; as outras condições mantêm as cores | condição do dente/face, sempre com legenda |
| Menu lateral | fundo branco, texto `#4C566B`, ativo `#00875A` com texto branco, hover `#F4F6F9`, sem borda | |

### Cor do profissional (paleta fixa)

Escolhida no cadastro do profissional (`professionals.color`). Única exceção,
junto com os PDFs, à regra de hex só no `globals.css`.

| Cor | Forte | Fundo claro | Texto |
|---|---|---|---|
| Verde | `#00875A` | `#E3F6ED` | `#05603F` |
| Azul | `#2563EB` | `#E8EFFF` | `#1D4ED8` |
| Violeta | `#6D28D9` | `#F1EBFF` | `#5B21B6` |
| Rosa | `#DB2777` | `#FCE7F3` | `#9D174D` |
| Âmbar | `#D97706` | `#FFF1D6` | `#8A5300` |
| Ciano | `#0891B2` | `#E0F5FA` | `#0E6377` |

Cor antiga salva no banco que não esteja na paleta: mostrar a mais próxima, sem
migrar dados.

## 3. Tipografia

- **Manrope** variável (400–800), por `next/font/google` em `src/app/layout.tsx`
  como `--font-sans`, `display: "swap"`. Uma família só, em tudo. Substitui a
  Montserrat.
- Títulos em **700** (no máximo 800). `font-black` (900) não é mais usado.

| Utilitário | Tamanho | Peso | Uso |
|---|---|---|---|
| `type-display` | 30px | 700, tracking −0,035em | título da página (`h1`) |
| `type-title` | 17px | 700, tracking −0,015em | título de cartão, janela, painel |
| `type-section` | 15px | 700 | título de seção dentro da tela |
| `type-kpi` | 32px | 700, tracking −0,04em, `tabular-nums` | número de indicador |
| `type-label` | 11px | 700, maiúsculas, tracking +0,08em | rótulo de indicador e cabeçalho de tabela |

Texto corrido: 14px na interface densa, 13px para metadado, 12px para data e
contador. Campos com 16px no celular (evita zoom do iOS). Todo número em `td`,
`th`, `input` e `.tabular` sai com `tabular-nums`. Títulos com
`text-wrap: balance`.

## 4. Componentes

Base shadcn/ui (`base-nova`, sobre Base UI), adaptada aos tokens acima. O
desenho de cada peça está nas prévias `docs/design/v3/`.

- **Botão:** cantos de 12px (`rounded-lg`; 10px, `rounded-md`, nos tamanhos pequenos), não pílula (pedido de 11/12/2026). Controle segmentado e chips da agenda seguem o mesmo canto. Primário verde com `shadow-primary`;
  secundário branco com borda `--input`; fantasma; destrutivo. Alturas 44px
  (principal) e 36px (compacto). Ícone sempre `aria-hidden`.
- **Campo** (`Input`, `Select`, `Textarea`): fundo `--muted`, raio 12px, rótulo
  em cima; em foco fica branco com borda verde. Erro com `aria-invalid` e
  mensagem escrita abaixo.
- **Cartão:** raio 24px, **sem borda**, `shadow-card`, `bg-card`. Nunca cartão
  dentro de cartão; dentro dele, blocos rebaixados (`--muted`, raio 16–20px) ou
  lista com divisor fino.
- **Selo e etiqueta** (`Badge`, `StatusBadge`): pílulas; situação de consulta
  sempre pelo mapa da Parte 2; o texto diz o estado, a cor nunca está sozinha.
- **Filtros e seletor segmentado:** pílulas; selecionado em preto (`--foreground`)
  com texto branco.
- **Abas de ficha** (`TabNav`): ícone + texto, sublinhado verde no ativo.
- **Tabela:** cabeçalho rebaixado em `type-label`, linhas com divisor fino,
  número alinhado à direita, cabendo na largura do tablet para cima.
- **Indicador:** cartão com brilho suave da cor no topo, ícone num quadrado
  branco de 46px, rótulo, número de 32px e linha de apoio, centralizados;
  variação numa pílula no canto.
- **Janela** (`Dialog`, `form-dialog.tsx`; janelas grandes da agenda em `EntryShell`): fundo escurecido, janela branca de
  raio 28px com sombra grande; cabeçalho com título de 21px, uma linha de
  explicação e fechar redondo; rodapé com Cancelar (sem borda), ação secundária
  (contorno) e principal (verde), com Ctrl+Enter onde já existe. Janelas grandes
  (Nova consulta, Novo orçamento) têm coluna de resumo à direita em fundo
  rebaixado, com os botões.
- **Gaveta** (`Sheet`, ex.: Novo paciente): entra pela direita com 12px de
  margem e rodapé fixo.
- **Confirmação:** ícone num quadrado colorido, pergunta como título, o que
  acontece em uma frase, aviso cinza quando houver (ex.: consulta marcada ao
  inativar) e dois botões; apagar de vez em vermelho, ação reversível
  (inativar) em preto.
- **Grade de horários** (`time-grid.tsx`, Nova consulta e Novo compromisso): 15 em 15 min, Manhã
  e Tarde em 8 colunas; livre com borda, ocupado apagado e riscado, início e fim
  em verde cheio, o meio em verde claro; embaixo "Das 09:00 às 10:15 · 1h15" e
  "Mostrar fora do expediente". Na Nova consulta, acima da grade, a semana com o
  tempo livre de cada dia.
- **Estado vazio:** quadrado de ícone, título curto, uma frase e no máximo uma
  ação.
- **Ícones:** só `lucide-react`, traço padrão, 16px em botão e lista.

## 5. Layout

- **Menu lateral flutuante:** cartão branco de 232px, 12px de margem da janela,
  raio 22px. Marca, busca ⌘K na largura toda, grupos do menu (itens de 36px,
  ativo preenchido de verde, contadores em pílula âmbar), rodapé com Ajuda,
  Novidades e o sino em ícones (nome na dica) e um cartão só com a clínica (e a
  unidade, quando há mais de uma) e a pessoa ("Felipe · Proprietário"); trocar
  de clínica ou unidade, senha e sair ficam no menu desse cartão. Modo **recolhido** de 72px (só ícones com
  tooltip), escolha salva por usuário; nenhuma tela recolhe ou abre o menu sozinha.
- **Sem barra no topo no computador:** o cabeçalho da página é a primeira coisa
  da tela. No celular, barra fina com menu, título e busca.
- **Conteúdo:** padding 18–22px; largura toda onde a prévia usa (agenda, quadros),
  sem o `max-w-6xl` nessas telas.
- **Espaço:** múltiplos de 4px; entre cartões 16–20px, dentro do cartão 20–24px.
- **Raios:** controle 12px; bloco interno 16–20px; cartão 24px; janela 28px;
  botão 12px (10px nos pequenos); etiqueta e filtro de lista em pílula; avatar 22%.
- **Sombras:** `shadow-card` `0 1px 2px rgb(13 20 36 / 0.03), 0 10px 28px -16px
  rgb(13 20 36 / 0.14)`; `shadow-primary` `0 10px 22px -12px rgb(0 135 90 /
  0.55)`. Nada além disso (mais a sombra grande da janela).
- **Degradê** `bg-hero`: `linear-gradient(150deg, #00915F 0%, #035E40 100%)`,
  texto branco.
- **Movimento:** o das peças do shadcn (100–200ms) e `transition-colors` em
  hover. Sem animação decorativa; `prefers-reduced-motion` respeitado.

## 6. Regras daqui pra frente (Redesign 3.0)

### 6.1 Moldura igual em toda tela

Cabeçalho de página (`page-header.tsx`): título de 30px em 700, uma linha de
resumo (com números do dia, trechos em verde ou laranja quando fizer sentido) e
ações à direita na linha do título; no celular descem. Sem sobrelinha colorida e
sem ponto final no título.

### 6.2 Miolo diferente em cada tela

Cada tela tem uma estrutura dominante (6.8). Antes de montar uma tela, escreva no
plano: `Estrutura dominante: X. Por quê: Y.`

### 6.3 Números

Dinheiro em centavos no banco e em R$ na tela (`Intl.NumberFormat('pt-BR')`).
Indicador com número de 32px, rótulo em `type-label` e variação em pílula com
texto ("▲ 12%"), nunca só cor.

### 6.4 Cartões e destaque

Cartão sem borda, só `shadow-card`. No máximo um `bg-hero` por tela, no número
que mais importa. Um botão principal (verde) por área; o resto secundário ou
fantasma.

### 6.5 Só tokens

Nenhuma cor solta em componente. Os únicos hex permitidos fora do `globals.css`
são os dos PDFs (6.9) e os da paleta fixa do profissional (Parte 2).

### 6.6 Não criar funcionalidade pelo desenho

O redesign é só interface: não muda regra de negócio, permissão, rota nem banco;
rótulos do menu e permissões continuam. O que a prévia mostra e o sistema não
tem (Modo TV, chamada por voz, alternância Recepção/Dentista…) fica fora da tela
e vai para `docs/PROGRESS.md` > "Visto na prévia, fora do escopo". As janelas
mantêm todos os campos e botões de hoje. A IA continua desligada até existir a
chave.

### 6.7 Acessibilidade e responsivo

- Contraste AA: 4,5:1 texto, 3:1 elemento grande. Os pares de token já passam;
  não clarear textos.
- Alvo de toque ≥ 44px nos botões principais, 36px nos compactos.
- Nenhuma barra de rolagem horizontal: do tablet para cima tudo cabe; no celular
  o que desliza desliza sem barra visível.
- Funciona a 360px sem a página alargar.
- Foco visível no anel `--ring`. Estados vazio, carregando e erro em toda tela.
- Estado e valor sempre **escritos**; interface em português do Brasil; sem
  emoji.

### 6.8 Estrutura dominante de cada tela

| Tela | Estrutura dominante | Por quê |
|---|---|---|
| Painel | indicadores + sala de espera ao vivo e próximas de hoje | a recepção abre o dia querendo saber quem chega e o que pede ação |
| Agenda | grade por profissional (dia), um profissional por vez (semana), clínica inteira (mês, `month-grid.tsx`); chips de dentista e de situação no topo; painel lateral de 300px | a recepção trabalha em cima do horário |
| Atendimentos | fila por situação com ações na linha | quem está esperando e o próximo passo de cada um |
| Pacientes | grupos em pílula, tabela e ficha rápida à direita | achar uma pessoa rápido |
| Ficha do paciente | painel único com abas, 4 números, odontograma, plano e coluna lateral (próxima consulta em `bg-hero`) | o paciente é o centro |
| Orçamentos | lista à esquerda, orçamento como documento à direita | revisar e enviar sem trocar de tela |
| Financeiro | extrato com filtro de situação | o que vence e o que entrou |
| CRM e Próteses | quadro em colunas | o trabalho é mover a coisa de etapa |
| Conversas (WhatsApp) | lista de conversas + conversa aberta | responder sem perder a fila |
| Relatórios | indicador de resumo + tabela exportável | a pergunta é "quanto" |
| Configurações | menu de áreas + formulários em blocos | muitos ajustes raros |

### 6.9 Fora da tela: PDFs

PDFs (`@react-pdf/renderer`) não leem variáveis CSS. As cores ficam em
`PDF_COLORS` (`src/lib/pdf/fonts.ts`) e na tabela do odontograma em PDF,
espelhando os tokens do tema claro. Ao trocar um token, troque o espelho.

## 7. Rotina de verificação visual

Obrigatória em toda tarefa que mexe em tela. Só commitar depois de passar.

1. `npm run lint`, `npm run typecheck` e `npm test` limpos; nas etapas de tela,
   os testes Playwright da área (ajustar seletores de texto ou classe que mudou,
   sem mudar o que o teste verifica).
2. Varredura estática da skill cara-propria sobre `src` sem ERRO novo. Exceções
   conhecidas: hex em PDF e na paleta do profissional, `transition-all` e
   `backdrop-blur` vindos do shadcn, `dark:` dos componentes shadcn.
3. Subir o app com o banco de testes (nunca o de produção) e entrar com um
   usuário de teste criado pelos scripts de e2e.
4. Abrir a tela mexida em 360, 390, 1280 e 1440px e comparar com a prévia em
   `docs/design/v3/`.
5. Rodar o medidor da skill no console: zero rolagem horizontal, alvos de toque
   no tamanho, contraste AA.
6. Comparar com a Parte 6. Corrigir e repetir até não sobrar falha.
