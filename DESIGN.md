---
name: Arcada
colors:
  fundo: "#F3F4F7"
  superficie: "#FFFFFF"
  rebaixo: "#F1F2F5"
  tinta: "#111827"
  tinta-2: "#4B5563"
  tinta-3: "#9AA1AB"
  linha: "#E7E9EE"
  linha-suave: "#EEF0F4"
  linha-campo: "#D9DCE3"
  acao: "#17707F"
  acao-hover: "#125866"
  acao-suave: "#E6F2F3"
  acao-texto: "#0E5562"
  ok: "#157A4C"
  alerta: "#9A5B0A"
  erro: "#B3261E"
  info: "#0E5562"
  dark-fundo: "#0F1318"
  dark-superficie: "#171C22"
  dark-tinta: "#F2F1EE"
---

# Design System: Arcada

Arcada é um SaaS de gestão para clínicas odontológicas (agenda, pacientes,
prontuário, orçamento, financeiro, CRM). As Partes 1–5 descrevem **o que o
código tem hoje** (tokens em `src/app/globals.css`, componentes em
`src/components/ui`, `src/components/app`, `src/components/forms` e
`src/components/layout`). A Parte 6 traz **as regras que valem daqui pra
frente**: onde o código diverge, a regra manda e a tela é ajustada quando for
mexida. A Parte 7 é a rotina de verificação obrigatória.

Histórico das decisões: `docs/REDESIGN.md` (seção "Redesign 2.0", aprovada pelo
dono do produto). Regras do produto: `CLAUDE.md`.

## 1. Atmosfera

- **Material:** mesa de trabalho clínica e limpa. Fundo cinza frio, cartões
  brancos como fichas sobre a mesa, menu lateral branco.
- **Luz:** sombra quase imperceptível (`shadow-card`) com borda de 1px no tom do
  fundo. A borda segura o cartão; a sombra só tira o peso de "recortado".
- **Cor de ação:** uma só, verde-azulado `#17707F` (petróleo claro). Botão
  principal, link, foco, item ativo, gráfico.
- **Voz da letra:** Montserrat em tudo. Black (900) nos títulos dá o tom firme de
  marca; pesos 400–600 no resto deixam a leitura leve.

Para quem: recepção, dentista e gestão de clínica pequena ou média, quase sempre
no computador da recepção (1280–1920px), às vezes no celular entre um paciente e
outro. Pressa alta; desconfiança de perder dado ou errar dinheiro. O sistema tem
de parecer firme, não "divertido".

Travas:

- Sem vidro escuro, sem neon, sem roxo-azul como cor de marca.
- Pastel (`tint-*`) só em detalhe: quadrado de ícone, etiqueta, avatar. Nunca no
  fundo de um cartão inteiro.
- No máximo **um** destaque com degradê (`bg-hero`) por tela, no número mais
  importante.
- Nada de emoji na interface.
- Identidade própria: referência de concorrente (Clinicorp) vale para fluxo e
  conteúdo, nunca para cor, logo ou composição copiada.

Temas: claro é o único exposto. O bloco `.dark` existe só para não quebrar as
classes `dark:` dos componentes shadcn; não há botão de tema.

## 2. Cores e papéis

Use sempre o token (classe do Tailwind ou `var(--…)`), nunca o hex solto.

| Token | Claro | Escuro | Papel |
|---|---|---|---|
| `--background` | `#F3F4F7` | `#0F1318` | fundo da página |
| `--card` / `--popover` | `#FFFFFF` | `#171C22` | cartão, painel, menu, diálogo |
| `--muted` / `--secondary` | `#F1F2F5` | `#232A32` | rebaixo: hover, campo desabilitado, faixa |
| `--track` | `#ECEEF2` | `#232A32` | trilho de barra de progresso e do seletor segmentado |
| `--foreground` | `#111827` | `#F2F1EE` | tinta 1: título, texto |
| `--muted-foreground` | `#4B5563` | `#B4B9C0` | tinta 2: descrição, metadado |
| `--border` | `#E7E9EE` | branco 10% | linha de cartão e divisória |
| `--border-soft` | `#EEF0F4` | branco 6% | divisória dentro de cartão |
| `--input` | `#D9DCE3` | branco 15% | borda de campo |
| `--primary` (+ `-hover`, `-foreground`) | `#17707F` / `#125866` / branco | `#4FB3C2` | ação |
| `--accent` / `--accent-foreground` | `#E6F2F3` / `#0E5562` | `#173B43` / `#E3F0F1` | ação suave: item ativo, botão secundário, avatar |
| `--ring` | `#17707F` | `#4FB3C2` | foco |
| `--success` (+ `-soft`) | `#157A4C` / `#E5F4EC` | | só estado: pago, em dia, confirmado |
| `--warning` (+ `-soft`) | `#9A5B0A` / `#FBF0DD` | | só estado: atenção, a vencer |
| `--destructive` (+ `-soft`) | `#B3261E` / `#FBE9E7` | | só estado: vencido, erro, alerta da anamnese |
| `--brand-deep` | `#0C3640` | | marca escura (PDF, logo) |

Cores de entidade (sempre acompanhadas do nome escrito):

| Família | Tokens | Uso |
|---|---|---|
| Tons pastel | `tint-sky`, `tint-mint`, `tint-lilac`, `tint-peach`, `tint-rose` (cada um com `-foreground`) | quadrado de ícone, etiqueta, avatar |
| Origem do lead | `source-instagram`, `source-google` (+ `-soft`) | pílula da origem no CRM |
| Odontograma | `tooth-caries`, `-restored`, `-planned`, `-crown`, `-implant`, `-canal`, `-missing`, `-other` (+ `-soft`), `tooth-outline`, `tooth-surface` | condição do dente/face, sempre com legenda |
| Gráfico | `chart-1` … `chart-5` | séries; a primeira é a cor de ação |
| Profissional | paleta fixa em `src/lib/professional-colors.ts` | ponto e faixa da coluna na agenda |

## 3. Tipografia

- **Montserrat** variável (100–900), carregada por `next/font` em
  `src/app/layout.tsx` como `--font-sans`. Uma família só, em tudo.
- Mono: `ui-monospace` só em código técnico (raramente aparece).

Escala (utilitários em `globals.css`):

| Utilitário | Tamanho | Peso | Uso |
|---|---|---|---|
| `type-display` | 32px → 38px a partir de 640px | 900, tracking −0,025em | título da página (`h1`) |
| `type-title` | 20px | 900, tracking −0,015em | título de diálogo, painel, cartão grande |
| `type-section` | 16px | 600 | título de seção dentro da tela |
| `type-kpi` | 30px | 600, `tabular-nums` | número de indicador |
| `type-label` | 11px | 600, maiúsculas, tracking +0,07em | rótulo de indicador e cabeçalho de tabela |

Texto corrido: 14px (`text-sm`) na interface densa, 13px (`text-[0.8125rem]`)
para metadado, 12px (`text-xs`) para data e contador. Campos usam 16px no
celular (evita zoom do iOS) e 14px do tablet para cima. Todo número em
`td`, `th`, `input` e `.tabular` sai com `tabular-nums`. Títulos com
`text-wrap: balance`.

## 4. Componentes

Base shadcn/ui no estilo `base-nova` (sobre Base UI), adaptada aos tokens acima.

- **Botão** (`components/ui/button.tsx`): altura 40px (44px no toque, via
  `pointer-coarse`), raio 12px. Variantes: `default` (ação, com `shadow-primary`),
  `outline` (branco com borda, o secundário padrão), `secondary` (ação suave),
  `ghost`, `destructive`, `on-dark` (sobre `bg-hero`). Tamanhos `sm` (32px),
  `lg` (44px) e ícone (`icon`, `icon-sm`, `icon-xs`). Ícone sempre `aria-hidden`.
- **Campo** (`components/ui/input.tsx`, `select.tsx`, `textarea.tsx`): 40px (44px
  no toque), raio 12px, borda `--input`, fundo branco; foco troca a borda para
  `--ring`; erro com `aria-invalid` e mensagem escrita abaixo.
- **Cartão**: `rounded-card` (20px) + `border` + `shadow-card` + `bg-card`. Nunca
  cartão dentro de cartão; dentro dele, lista com `divide-y` ou blocos com borda
  1px (`rounded-xl border`).
- **Formulário longo**: `FormSections` (`components/forms/form-sections.tsx`):
  título e explicação à esquerda (15rem), campos à direita; um embaixo do outro no
  celular; rodapé com o botão de salvar à direita.
- **Selo** (`components/app/status-badge.tsx`): pílula de 24px com ponto e texto,
  tons `success`, `warning`, `danger`, `info`, `neutral`. O texto sempre diz o
  estado; a cor nunca está sozinha.
- **Abas** (`components/app/tab-nav.tsx`): sublinhado de 2px na cor de ação no
  ativo. Do tablet para cima quebram de linha; no celular deslizam sem barra.
- **Seletor segmentado** (`components/app/segmented-control.tsx`): trilho
  `--track`, opção ativa em branco com `shadow-segment`.
- **Filtro em pílula**: selecionado em pílula escura (tinta, texto branco), como
  em Pacientes e Financeiro.
- **Tabela**: cabeçalho em `type-label`, linhas com `divide-y divide-border-soft`,
  número alinhado à direita. Do tablet para cima a tabela cabe na largura (título
  de coluna quebra de linha); no celular desliza sem barra.
- **Diálogo e painel lateral** (`dialog.tsx`, `sheet.tsx`): cabeçalho com título e
  fechar, corpo com rolagem própria, rodapé fixo com Cancelar e a ação principal.
  No celular o diálogo grande ocupa a tela.
- **Estado vazio** (`components/feedback/empty-state.tsx`): cartão com quadrado de
  ícone em `accent`, título `type-section`, uma frase e no máximo uma ação.
- **Indicador**: cartão próprio (não faixa com divisórias): quadrado de ícone em
  pastel, `type-label`, `type-kpi` e uma linha de contexto; variação colorida ao
  lado do contexto.
- **Ícones**: só `lucide-react`, traço padrão, 16px (`size-4`) em botão e lista.

## 5. Layout

- **Moldura do app**: menu lateral fixo de 248px (`w-62`) a partir de 1024px; no
  celular, barra de 56px com o menu em gaveta. Conteúdo em `max-w-6xl`
  (1152px), margem lateral 16px → 32px, 32px → 40px de respiro vertical. A Agenda
  usa a largura toda (`data-agenda-wide`).
- **Espaço**: múltiplos de 4px do Tailwind; entre blocos da tela 24px
  (`space-y-6`), dentro do cartão 16–24px, entre campos 16px.
- **Raios**: cartão 20px (`rounded-card`); botão, campo e quadrado de ícone 12px
  (`rounded-lg`/`rounded-xl`); pílula e selo totalmente redondos; avatar 22%
  (`rounded-avatar`).
- **Sombras**: `shadow-card` (cartão), `shadow-primary` (botão principal),
  `shadow-segment` (opção ativa do seletor). Nada além disso.
- **Movimento**: o das peças do shadcn (abrir/fechar de diálogo e menu, 100–200ms)
  e `transition-colors` em hover. Sem animação decorativa.

## 6. Regras daqui pra frente

### 6.1 Moldura igual em toda tela

`PageHeader` (`components/layout/page-header.tsx`): título em `type-display` à
esquerda, uma linha de descrição em tinta 2 embaixo, ações à direita na linha do
título (no celular descem). Dentro de Configurações, `SubpageHeader` com o mesmo
desenho. Ficha do paciente: volta "‹ Pacientes", avatar ou foto, nome em
`type-display`, selos ao lado do nome, ações à direita e as abas embaixo.

Decisão: sem sobrelinha colorida e sem ponto final no título. O título curto e
pesado em Montserrat Black é a assinatura aprovada no Redesign 2.0.

### 6.2 Miolo diferente em cada tela

Cada tela tem uma estrutura dominante que diz o que ela é (tabela 6.8). Antes de
montar uma tela nova, escreva no PR ou no plano: `Estrutura dominante: X. Por
quê: Y.` Faixa de indicadores + tabela repetida em telas seguidas é reprovação.

### 6.3 Números

Dinheiro em centavos no banco e em R$ na tela (`Intl.NumberFormat('pt-BR')`).
Número grande em `type-kpi` com rótulo em `type-label`; variação em texto ("▲ 12%
sobre outubro") ao lado do contexto, nunca só cor. Comparação em uma linha.

### 6.4 Cartões e destaque

Borda 1px + `shadow-card`, sempre os dois e sempre leves (decisão do Redesign
2.0: a sombra é quase invisível e só tira o aspecto recortado). No máximo um
`bg-hero` por tela, no número que mais importa (no Painel, o recebido no mês).
Um único botão principal (`default`) por área; o resto `outline` ou `ghost`.

### 6.5 Imagem e ícones

Imagem real sempre que existir (logo da clínica, foto do paciente, arquivos do
prontuário) por URL assinada; sem imagem, iniciais no avatar. Ícones só de
`lucide-react`. Proibido emoji como ícone. Foto de banco: nunca.

### 6.6 Pouco texto

Nenhum parágrafo onde caiba um número, um selo ou um botão. Estado, valor e
alerta sempre **escritos** ("R$ 350,00 vencido", "Financeiro em dia"), nunca só
cor. Interface e mensagens em português do Brasil.

### 6.7 Acessibilidade e responsivo

- Contraste AA (4,5:1 texto, 3:1 elemento grande).
- Alvo de toque ≥ 44px em todo controle (`pointer-coarse:h-11` / `min-h-11`).
- Nenhuma barra de rolagem horizontal: do tablet para cima tudo cabe (abas e
  quadros quebram de linha, tabela quebra o título da coluna, odontograma
  encolhe para caber no cartão); no celular o que precisa deslizar desliza sem
  barra visível (regra global em `.overflow-x-auto`).
- Funciona a 360px sem a página alargar.
- Foco visível no anel `--ring`. Estados vazio, carregando e erro em toda tela.
- `prefers-reduced-motion` respeitado pelas animações das peças.

### 6.8 Estrutura dominante de cada tela

| Tela | Estrutura dominante | Por quê |
|---|---|---|
| Painel | número de destaque (`bg-hero`) + indicadores em cartões | a gestão abre o dia querendo saber quanto entrou e o que pede ação |
| Agenda | grade de horários por profissional, largura toda, calendário e filtros à direita | a recepção trabalha em cima do horário; o resto é apoio |
| Pacientes | lista com segmentos em pílula e busca | achar uma pessoa rápido é o trabalho |
| Ficha do paciente | prontuário com cabeçalho fixo e abas; Resumo em cartões de assunto | o paciente é o centro; cada aba é uma gaveta do prontuário |
| Odontograma | arcada desenhada com painel do dente ao lado | o dentista pensa por dente e por face |
| Orçamento (montar) | três colunas: catálogo · plano proposto · total | escolher, revisar e fechar o preço sem trocar de tela |
| Financeiro | extrato de contas com filtro de situação | o que importa é o que vence e o que entrou |
| CRM e Próteses | quadro em colunas (funil / etapas) que quebram de linha | o trabalho é mover a coisa de etapa |
| Relatórios | um indicador de resumo + tabela exportável | a pergunta é "quanto", e a resposta vai para o Excel |
| Configurações | menu de áreas à esquerda + formulários em blocos (`FormSections`) | muitos ajustes raros: achar a área e entender cada campo |

### 6.9 Fora da tela: PDFs

PDFs (`@react-pdf/renderer`) não leem variáveis CSS. As cores ficam em
`PDF_COLORS` (`src/lib/pdf/fonts.ts`) e na tabela de cores do odontograma em
PDF, espelhando os tokens do tema claro. Ao trocar um token, troque o espelho.
Papel timbrado com logo, nome e documento da clínica; listas por
`src/lib/pdf/report-pdf.tsx`.

## 7. Rotina de verificação visual

Obrigatória em toda tarefa que mexe em tela. Só commitar depois de passar.

1. `npm run lint` e `npm run typecheck` limpos.
2. Varredura estática da skill cara-propria sobre `src` sem ERRO novo. Exceções
   conhecidas, com porquê: hex em PDF e na paleta de profissionais (6.9 e
   Parte 2), `transition-all` e `backdrop-blur` vindos do shadcn, `dark:` dos
   componentes shadcn.
3. Subir o app com o banco de testes (nunca o de produção) e entrar com um
   usuário de teste criado pelos scripts de e2e.
4. Abrir a tela mexida em 360, 390, 1280 e 1440px.
5. Rodar o medidor da skill no console: zero rolagem horizontal, texto ≥ 12px só
   em metadado, alvos ≥ 44px no toque, contraste AA.
6. Comparar com a Parte 6 e com a lista anti-IA da skill.
7. Corrigir e repetir até não sobrar falha. Prints de antes/depois em
   `docs/design/screens/` quando a etapa pedir.
