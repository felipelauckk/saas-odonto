# Referências de design — Arcada (novo padrão, dez/2026)

Este documento complementa `docs/design/` e vale para todo redesenho de tela a partir daqui. **Onde conflitar com `docs/REDESIGN.md` (cor azul-petróleo, fonte Montserrat, menu lateral, tokens), vale este documento.** Ele não muda regra de negócio, permissão nem banco: é só interface.

**Telas de referência (prévia no canvas, página "Novo padrão"):** Agenda (dia, semana e mês), Ficha do paciente, Painel do dia, Pacientes, Financeiro, Atendimentos, CRM, Orçamentos, Retornos, Conversas, Configurações, Próteses, Estoque e Relatórios. Os arquivos dessas telas estão em `docs/design/v3/` e o plano de implementação em `docs/design/REDESIGN-3.md`. Use-os para layout, espaçamento e hierarquia. As telas antigas (`docs/design/*.dc.html` fora da pasta `v3`) ficam só como histórico. **Não copie o código do protótipo**: a implementação usa os componentes do projeto (shadcn/ui + Tailwind).

## De onde vêm as ideias

A referência principal é o **Pulso** (`github.com/matheusmongarde/pulse`, licença MIT), um sistema de clínica open source. A decisão (dez/2026) é seguir **bem de perto o visual dele**: fundo gelo, cartões grandes arredondados, números grandes centralizados, ícones em quadradinhos, botões em pílula e item ativo do menu preenchido. O que diferencia o Arcada é a cor (verde esmeralda), o nome, o símbolo e o conteúdo odontológico (odontograma, plano de tratamento, cadeiras).

Se algum trecho de código do Pulso for aproveitado, mantenha o aviso de licença MIT dele no arquivo.

## Tokens (substituem os atuais em `src/app/globals.css`)

### Tema claro

| Papel | Valor | Uso |
| --- | --- | --- |
| Fundo | `#EDF0F4` | Fundo da aplicação (gelo) |
| Cartão | `#FFFFFF` | Cartões, menu lateral |
| Rebaixo | `#F4F6F9` | Blocos dentro de cartão, campos, abas segmentadas |
| Linha | `rgba(13,20,36,0.07)` | Divisores |
| Linha forte | `rgba(13,20,36,0.14)` | Borda de botão secundário e filtros |
| Tinta 1 | `#0D1424` | Títulos e dados |
| Tinta 2 | `#4C566B` | Texto secundário |
| Tinta 3 | `#636C80` | Legendas e metadados |
| Destaque | `#00875A` | Verde esmeralda: botão primário, item ativo do menu, aba ativa |
| Destaque claro | `#12B886` | Logo, ponto "ao vivo", início de degradê |
| Destaque suave | `#E3F6ED` | Pago, confirmado, realizado |
| Destaque escuro | `#05603F` | Texto sobre destaque suave |
| Informação | `#2563EB` / suave `#E8EFFF` / texto `#1D4ED8` | Em atendimento, dente em andamento |
| Atenção | `#E07B1A` / suave `#FFF3E6` / texto `#B45309` | A confirmar, esperando, pendente |
| Erro | `#E02D44` / suave `#FFEEF0` / texto `#B91C3B` | Falta, alergia |
| Violeta | suave `#F1EBFF` / texto `#5B21B6` | Primeira consulta, indicação, na clínica |
| Âmbar | suave `#FFF1D6` / texto `#8A5300` | Contadores do menu, planejado |
| Rosa | `#DB2777` / suave `#FCE7F3` / texto `#9D174D` | Aniversariantes, boleto |

**Cor de cada dentista** (identidade na agenda, nunca para status): Dra. Ana = verde, Dr. Bruno = azul, Dra. Carla = violeta, Dr. Diego = rosa. No sistema, a cor é escolhida no cadastro do profissional, numa paleta fixa dessas cores.

### Tema escuro

Fundo `#0A0E12`, cartão `#12181D`, rebaixo `#192127`, tinta `#EEF2F5` / `#B0BAC4` / `#8893A0`, destaque `#10B981`, destaque suave `#10291F`, texto sobre destaque suave `#A7F3D0`.

### Forma

- **Fonte:** Manrope em tudo (400 a 800, via `next/font/google`), com números tabulares. Substitui a Montserrat.
- **Títulos:** H1 30px peso 700, `letter-spacing: -0.035em`. H2 de cartão 16–17px peso 700.
- **Raios:** cartão 24–26px, bloco interno 16–20px, controle 11–12px, **botões e filtros em pílula (999px)**.
- **Sombra de cartão:** `0 1px 2px rgba(13,20,36,0.03), 0 10px 28px -16px rgba(13,20,36,0.14)`, sem borda.
- **Botão primário:** verde preenchido, pílula, 44px de altura, sombra verde suave embaixo.
- **Indicadores:** cartão com leve brilho colorido no topo, ícone num quadradinho branco de 46px, rótulo, número de 32px e linha de apoio, tudo centralizado; variação numa pílula no canto.

## Estrutura da aplicação

- **Menu recolhido em ícones (72px)** nas telas que são uma área de trabalho larga: Agenda e CRM. Nas demais, o menu aberto.
- **Menu lateral flutuante e enxuto (232px):** cartão branco com 12px de margem. De cima para baixo: logo e botão de recolher; seletor de clínica e unidade; busca com ⌘K; alternância Recepção / Dentista; menu em grupos (Operação, Pacientes, Gestão, Sistema) com itens de 36px; no rodapé, ícones de Modo TV, site, tema e sair. O **item ativo é preenchido de verde**, com texto branco.
- **Sem barra no topo no computador.** O cabeçalho da página é a primeira coisa da tela. No celular, uma barra fina com menu, título e busca.

## Regras de toda tela

1. **Cabeçalho igual em toda tela:** título, uma linha de resumo com números do dia (ex.: "14 consultas · 10 confirmadas · 3 sem confirmação") e as ações à direita, que descem para baixo do título no celular.
2. **Miolo diferente em cada tela.** Duas telas seguidas não podem ter a mesma forma ("4 indicadores + tabela").
3. **No máximo um bloco grande preenchido de verde por tela** (ex.: "Próxima consulta" na ficha). Botões e item ativo do menu não contam.
4. **Cor de status sempre com significado** e sempre a mesma: verde = pago/confirmado, azul = em atendimento, laranja = pendente, vermelho = falta/alergia, violeta = primeira consulta.
5. **Nunca cartão dentro de cartão.** Dentro de um cartão use áreas com fundo rebaixo, sem sombra nem borda.
6. **Nenhuma cor solta no código:** sempre token.
7. **Gaveta lateral no lugar de janela cheia** para ficha rápida, nova consulta e orçamento.
8. **Estado vazio** explica o que aparece ali e traz um botão de ação. Nunca "Nenhum dado encontrado".
9. Nada de degradê, emoji como ícone ou ilustração genérica. Ícones lucide com traço 1.75.

## Padrões por tela

### Agenda (tela inteira só para ela)
- **É a tela mais importante do sistema e ocupa a tela toda.** Nela o menu lateral fica recolhido em ícones (72px), com o item ativo verde e as dicas no passar do mouse.
- **Cabeçalho numa linha:** "Agenda" e a data; Hoje com setas; Dia/Semana/Mês; busca; Bloquear horário; Nova consulta.
- **Linha de filtros:** um chip por dentista (com iniciais coloridas, liga e desliga a coluna) e chips de situação com contagem, que servem também de legenda (Concluídas, Em atendimento, Na clínica, Confirmadas, A confirmar).
- **Grade do dia das 7h às 19h**, uma coluna larga por dentista. No cabeçalho da coluna: iniciais, nome, especialidade e cadeira, número de consultas e barra de ocupação ("7h de 10h"). Linhas de hora e de meia hora; o que já passou fica levemente sombreado; **linha vermelha do "agora"** com o horário.
- **Blocos de consulta:** cor pela situação (concluída cinza, em atendimento azul com borda, na clínica violeta, confirmada verde, a confirmar laranja com borda tracejada); horário e etiqueta (Pago, valor pendente, 1ª); nome; procedimento a partir de 1 hora; observação a partir de 1h15. Consultas de até 45 min mostram só horário e nome, numa linha só quando têm 30 min. Bloqueios (almoço, curso, reunião) listrados; fora do expediente do dentista em listras claras.
- **Painel lateral (300px):** consulta selecionada (paciente, horário, procedimento, dentista, chegada, pagamento, alergia, Abrir ficha e Remarcar), minicalendário do mês com pontinhos de lotação, e lista de espera com botão Encaixar.

### Agenda · semana
- Mesmo cabeçalho e menu recolhido da visão de dia, com "Semana" ativo e o período no subtítulo.
- **Um dentista por vez:** os chips do topo viram seleção única (o ativo fica preto). Com 4 dentistas e 6 dias na tela, as consultas ficariam finas demais para ler.
- **Segunda a sábado, das 7h às 19h.** Cabeçalho de cada dia: dia da semana, número, total de consultas e barra de ocupação; hoje fica com fundo verde claro e número em círculo verde. Dias que já passaram ficam sombreados, e a linha vermelha do "agora" aparece só na coluna de hoje.
- Fora do expediente (antes de abrir, depois de fechar, sábado à tarde) em listras claras; almoço e cursos listrados com borda tracejada. Falta em vermelho claro com a etiqueta "Faltou".
- **Painel lateral:** resumo da semana do dentista (consultas, previsto, a confirmar, faltas e barra de ocupação), **Horários livres** calculados a partir de agora (45 min ou mais) com botão Agendar, e atalho para a lista de espera.

### Agenda · mês
- **A clínica inteira, todos os dentistas.** Grade de domingo a sábado; cada dia mostra o número, o total de consultas, **uma barrinha de ocupação por dentista** (na cor dele) e uma etiqueta: faltas nos dias que passaram, "a confirmar" nos próximos, ou o nome do feriado.
- Hoje com borda e fundo verde; dias passados com fundo rebaixado; domingos, feriados e recesso listrados com "Fechado"/nome; dias de meio expediente (sábado, vésperas) com metade da capacidade.
- **Painel lateral:** números do mês (consultas, ocupação, faltas, a confirmar), ocupação por dentista, resumo do dia selecionado com "Abrir o dia" e a lista de feriados e bloqueios.

### Painel do dia
- Tela de entrada da recepção, com o que antes ficava em cima da agenda.
- **4 indicadores:** Na clínica agora, Ainda vão chegar, Atendidos (x/total) e Recebido hoje.
- **Coluna principal:** Sala de espera ao vivo (blocos largos com situação, etiquetas e ações Chamar, Iniciar, Chegou, Faltou) e Próximas de hoje (lista com horário, paciente e situação, e o botão Abrir agenda completa).
- **Coluna lateral:** Caixa de hoje, Falta confirmar (WhatsApp por paciente e para todos) e Para a recepção fazer.

### Ficha do paciente
- **A ficha inteira é um painel branco único**, sem cartões soltos: cabeçalho, abas, conteúdo e barra de atendimento.
- **Cabeçalho:** avatar, nome grande, contato e CPF, "Etapa" (seletor do CRM) e etiquetas; à direita, Voltar para a agenda e WhatsApp.
- **Abas com ícone** e sublinhado verde: Visão geral, Prontuário, Orçamentos, Financeiro, Fotos, Documentos, Exames, Agendamentos.
- **4 números** em blocos rebaixados: Em aberto (laranja), Já pago (verde), Consultas e Paciente desde.
- **Odontograma desenhado como arcadas** (superior e inferior em U, dentes do tamanho real, número ao lado), com cor por situação e o dente selecionado destacado. Ao lado, o painel do dente (nome, faces, histórico, Registrar procedimento, Fotos).
- **Plano de tratamento** com barra de progresso, linhas com dente, procedimento, dentista, situação e valor, e total.
- **Coluna lateral** separada por uma linha: Próxima consulta (bloco verde em degradê), Anamnese em etiquetas, Notas com autor e campo de nova nota, Retorno.
- **Barra fixa embaixo:** "Em atendimento desde…" com Registrar evolução e Finalizar atendimento.

### Pacientes (lista)
- Cabeçalho com total, novos do mês e retorno vencido; botões Importar e Novo paciente.
- **Grupos em pílula com contagem:** Todos, Em tratamento, Retorno vencido, Aniversariantes, Com saldo em aberto, Inativos.
- **Tabela num cartão:** busca por nome, CPF ou telefone, filtro de dentista e ordenação. Colunas: Paciente (iniciais coloridas, nome, telefone e etiquetas como Alergia e Aniversário), Consultas (próxima em destaque, verde quando é hoje, e a última com o dentista), Situação, Saldo (laranja em aberto, vermelho atrasado) e WhatsApp. Linha selecionada com fundo verde claro. Paginação no rodapé.
- **Ficha rápida à direita** do paciente selecionado: iniciais, nome, idade e telefone, etiquetas, próxima consulta, paciente desde, plano de tratamento, como conheceu, última mensagem, últimos procedimentos e os botões Abrir ficha e Agendar.

### Financeiro
- Cabeçalho com o período (Hoje, Semana, Mês, Ano), Exportar e Novo lançamento.
- **4 indicadores:** Recebido no mês, Despesas pagas, **Resultado (o bloco verde preenchido da tela)** e A receber (com atrasados).
- **Receita por mês:** 12 meses em barras duplas (recebido em verde, despesas em cinza), mês atual em verde forte com o valor em cima.
- **Previsto do mês** em anel (quanto do esperado já entrou) e **Como pagaram** em barra empilhada com Pix, Crédito, Débito, Dinheiro e Boleto.
- **Últimos recebimentos** (paciente, procedimento e dentista, forma de pagamento em pílula, valor e quando) e **Contas a pagar** (data em bloco, vencendo amanhã em vermelho, valor e total).

### Atendimentos (fila do dia)
- 4 indicadores (na clínica, ainda vão chegar, atendidos, falta receber hoje).
- **Fila em lista** com abas por situação (Na clínica, Ainda vão chegar, Atendidos, Faltas) e aviso de "chamada por voz ligada". Cada linha: horário e cadeira em bloco, paciente com etiquetas, procedimento e dentista, situação e ações diretas (Ficha, Chamar, Iniciar, Chegou, **Receber R$ X** em verde).
- Lateral: Caixa de hoje com Fechar o caixa e "Depois da consulta" (retornos, pedidos de exame, orçamentos a enviar).
- **Janela "Receber pela consulta"**: 5 formas em botões grandes (Pix, Crédito, Débito, Dinheiro, Boleto), valor editável, QR do Pix com copiar código e enviar no WhatsApp, e "Pix recebido, confirmar". Fundo escurecido por trás.

### CRM (kanban)
- Menu recolhido. Barra com busca, filtros de origem e responsável e três números: em jogo, taxa de aprovação e tempo até aprovar.
- **5 etapas:** Novo contato, Avaliação marcada, Orçamento enviado, Negociando e Aprovado. Cada coluna mostra quantidade e soma em R$.
- **Cartão:** nome, interesse, valor, origem em pílula colorida (Instagram rosa, Google azul, Indicação violeta, Site/WhatsApp verde), um detalhe (há quanto tempo, visto 2x, pediu 10x), **próxima ação** (laranja se é hoje, vermelha se atrasou) e iniciais do responsável. Cartão em destaque com borda verde. Rodapé "+ N contatos".

### Orçamentos
- Lista à esquerda com abas (Abertos, Aprovados, Recusados), busca e cartões com paciente, número, itens, valor e situação (Enviado, Visualizado, Vence em X dias, Negociando, Aprovado).
- **Orçamento aberto à direita, como um documento:** número, paciente, quem fez, validade e "Visualizado 2 vezes"; tabela de itens (dente, procedimento, qtd, valor); subtotal, desconto e total grande; **formas de pagamento** (à vista no Pix com desconto destacado, cartão, entrada + boletos); **histórico** em linha do tempo (criado, enviado, visualizado, lembrete agendado). Rodapé com PDF, Enviar de novo, Gerar contrato e **Marcar como aprovado**.

### Retornos
- 4 números (vencidos, vencem este mês, próximos 30 dias e **voltaram este mês** em verde com o valor recuperado).
- Lista com seleção: abas por prazo, paciente e último procedimento, tipo de retorno em pílula (limpeza, manutenção, implante, clareamento), "venceu há X" em vermelho ou laranja, último contato com ponto colorido e botão Lembrar. **Barra escura de seleção em lote:** "4 pacientes selecionados · Lembrar os 4 pelo WhatsApp".
- Lateral: **prévia da mensagem no estilo WhatsApp** com as partes variáveis marcadas (nome, tempo, procedimento, dentista, horários livres) e o lembrete automático com as regras por tipo.

### Conversas (WhatsApp)
- Painel único em 3 partes. **Lista:** busca, filtros (Todas, Não lidas, Novos contatos) e conversas com prévia, hora, contador de não lidas e etiqueta (Novo contato, Confirmou, Quer remarcar, Financeiro).
- **Conversa:** cabeçalho com Ligar; balões no estilo WhatsApp com o nome de quem respondeu; **sugestão de resposta** em violeta com "Usar"; atalhos (horários livres, endereço, valores, pedir CPF); campo de mensagem com anexo e enviar.
- **Painel do contato:** etiquetas, etapa no CRM, **horários livres para avaliação com "Enviar"**, Cadastrar como paciente e nota interna.

### Configurações
- Menu de seções em grupos (Clínica, Atendimento, Comunicação, Conta).
- **Profissionais:** iniciais, nome, função em pílula, especialidade e CRO, **cor na agenda** (6 cores; a escolhida com anel), cadeira. Aviso de que a cor identifica o dentista e nunca a situação.
- **Horário de atendimento** por dentista: um interruptor por dia, faixas de horário em blocos, observação (curso, a cada 15 dias) e botão para adicionar faixa.
- Barra escura fixa embaixo: "2 alterações não salvas · Descartar · Salvar alterações".

### Próteses
- Cabeçalho com total no laboratório, atrasados e prontos para prova; botões Laboratórios e Nova prótese. 4 números (no laboratório, atrasados, prontos para prova, entregues no mês).
- **Lista de trabalhos com etapas:** cada trabalho mostra paciente, peça, dentista, laboratório, situação em pílula (atrasada em vermelho, prova hoje em laranja, pronta em verde, prazo em cinza), uma ação (Cobrar laboratório, Agendar prova, Agendar entrega, Ver pedido) e **a linha de etapas** Moldagem → Enviada → Produção → Prova → Ajuste → Entregue, com as feitas em verde e a atual em destaque (vermelha se está atrasada).
- Lateral: laboratórios com prazo médio, % no prazo em barra (vermelha quando ruim) e WhatsApp; resumo do mês (custo de laboratório, cobrado dos pacientes, margem).

### Estoque
- Cabeçalho com materiais, abaixo do mínimo e vencendo; botões Registrar saída e Registrar entrada. 4 números (materiais, abaixo do mínimo, vencem em 60 dias, valor em estoque).
- **Lista de materiais:** busca, "só abaixo do mínimo" e categorias em pílula. Cada linha: sigla colorida da categoria, nome, marca, **quantidade com barra de nível e um traço marcando o mínimo** (vermelha abaixo do mínimo, laranja perto, verde ok), validade e lote (vermelho/laranja quando perto), botões − e +.
- Lateral: **Comprar agora** (quantidade sugerida, fornecedor, valor, total e "Gerar pedido de compra") e **Validade próxima** com a data em bloco.

### Relatórios
- Mês fechado com setas, Planilha e Relatório em PDF; seções em pílula (Visão geral, Atendimentos, Financeiro, Equipe, Pacientes).
- 4 indicadores com variação contra o mês anterior (atendimentos feitos, taxa de falta, pacientes novos, ticket médio); a variação fica verde quando é boa, mesmo se o número caiu (falta menor).
- **Atendimentos por dia** em barras (feitos em verde, faltas em vermelho em cima), só dias de atendimento.
- **De onde vieram os novos** em anel com legenda e uma frase de leitura ("a indicação fecha mais").
- **Por dentista** em tabela (feitos, faltas, ocupação em barra na cor do dentista, produção, repasse com %) e **O que mais faturou** em barras horizontais.

### Janelas (padrão para todas)
- Abrem sobre a tela escurecida. Janela branca com raio 28px; cabeçalho com título, uma linha de explicação e fechar redondo; rodapé com Cancelar, ação secundária e ação principal verde; atalho Ctrl+Enter quando houver.
- **Nova consulta:** abas Consulta e Compromisso; paciente escolhido em destaque (com alerta da anamnese); dentista em pílulas com a cor dele; **dias da semana em blocos com as horas livres** (lotado fica tracejado); **horário marcado numa grade de 15 em 15 min** (Manhã e Tarde; clique no início e depois no fim; ocupado riscado; a faixa escolhida fica verde), **sem duração fixa**: a duração só aparece calculada ("Das 09:00 às 10:15 · 1h15"); procedimentos em lista com "Adicionar procedimento"; cadeira em controle segmentado; repetir; observações. À direita, o resumo: data e horário grandes, dados da consulta, "Horário livre" em verde, alerta da anamnese em vermelho e os botões Agendar consulta e Agendar e marcar outra.
- **Novo paciente (gaveta):** etapas em pílula numerada (Dados, Contato, Endereço, Saúde, Origem); nome e celular obrigatórios; gênero e origem em pílulas; **Saúde e alertas em bloco vermelho claro**, com os alertas em pílula (o marcado fica vermelho cheio) e "Alergia a quê?"; LGPD no rodapé fixo com Salvar e agendar e Salvar paciente.
- **Nova cobrança:** paciente, descrição, valor grande, vencimento com atalhos (Hoje, Em 7 dias, Em 30 dias) e data.
- **Novo compromisso** (aba Compromisso da mesma janela): nome com sugestões (Almoço, Reunião, Curso, Folga); para um profissional ou a clínica toda; data e dia inteiro; **a mesma grade de 15 em 15 min**; repetição em pílulas; observações. No resumo, o nome, a data e o horário, e o **"Bloqueia a agenda?"** (desligado, o compromisso só aparece na agenda).
- **Novo orçamento:** paciente e dentista responsável; tabela de procedimentos (dente, procedimento, qtd, valor, remover) com busca na tabela de preços da clínica; validade e observação. À direita: subtotal, desconto, total grande, formas de pagamento oferecidas (marcáveis, a melhor com borda verde) e Salvar e enviar no WhatsApp / Salvar sem enviar.
- **Confirmação:** ícone num quadrado colorido, pergunta como título ("Inativar Larissa Weber?"), o que acontece em uma frase, um aviso quando houver algo ligado (consulta marcada) e os botões. Inativar em preto; excluir de vez em vermelho.

## O que não trazer do Pulso
- Corpo 3D, SUS, "pedágio", modo agência.
- Nomes apelativos de tela ("Agenda Blindada", "Raio-X de Sangria").
- O azul e o mascote dele: no Arcada o destaque é verde esmeralda.

## Ordem sugerida de implementação
1. Tokens, fonte e componentes base (botão, campo, cartão, pílula, abas) — troca global, sem mexer em tela.
2. Menu lateral flutuante e cabeçalho padrão de tela.
3. Agenda.
4. Ficha do paciente.
5. As demais telas, uma por vez, cada uma com plano revisado antes de executar.
