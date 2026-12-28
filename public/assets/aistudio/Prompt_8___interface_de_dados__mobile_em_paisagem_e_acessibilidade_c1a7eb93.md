# Prompt 8 — interface de dados, mobile em paisagem e acessibilidade

Use como referência a clareza de managers orientados a dados, sem copiar identidade visual, layout ou assets de outro jogo.

## Princípio de interface

Tabela para comparar. Gráfico para entender tendência. Prancheta para planejar. Cena 3D para marcar momentos importantes.

## Elenco

Criar tabela configurável com jogador, posição, idade, overall, potencial, forma, condição, fadiga, moral, jogos, gols, assistências, xG, xA, nota, salário, valor, contrato, cláusula e compatibilidade tática.

Permitir busca, filtro, ordenação, colunas ocultáveis, seleção, comparação, painel lateral e ações funcionais.

## Mercado

Criar tabela com jogador, clube, posição, idade, overall, potencial, valor, salário, contrato, disponibilidade, interesse, adequação, scout e status da negociação.

Permitir filtros por posição, idade, overall, potencial, valor, salário, contrato, modalidade, nacionalidade, liga e encaixe.

## Contratos, scouting, finanças e adversário

Aplicar a mesma lógica de tabela e filtro a:

- contratos próximos do vencimento;
- jogadores insatisfeitos;
- scouting;
- relatórios de adversário;
- finanças;
- classificação;
- calendário;
- histórico;
- rankings;
- seleção;
- mercado de treinadores.

Cada linha deve abrir o fluxo correto e não apenas um botão decorativo.

## Prancheta

Manter o campo visual, arrastar, toque, formações livres e instruções. Adicionar painel lateral com nota na função, familiaridade, condição, risco de fadiga, cobertura e impacto por setor.

## Dashboard

Mostrar próximo jogo, tabela, forma, moral, diretoria, caixa, lesões, contratos, objetivo, risco e decisões pendentes.

Criar uma central de decisões com prioridade, prazo, impacto e ação.

## Mobile em paisagem

Implementar uma experiência própria para tela deitada:

- tabelas com rolagem horizontal controlada;
- primeira coluna fixa quando adequado;
- modo `Essencial` e `Completo`;
- toque para abrir prévia;
- substituição de hover por toque prolongado ou botão;
- ações acessíveis na parte inferior;
- fonte legível;
- botões com área de toque suficiente;
- prancheta utilizável com toque;
- modo econômico;
- redução de movimento;
- fallback sem WebGL.

## Desktop

Aproveitar telas largas com painel lateral, múltiplas colunas, atalhos e prévias sem perder o contexto.

## Acessibilidade

Adicionar:

- foco visível;
- navegação por teclado;
- contraste suficiente;
- labels em controles;
- estados de erro explicados;
- estados vazios úteis;
- tamanho de fonte ajustável;
- redução de movimento;
- áudio opcional;
- vibração opcional;
- leitura textual de informações essenciais.

## Performance visual

Não montar WebGL para cada linha. Não carregar todos os GLBs no boot. Usar lazy loading para cenas pesadas e manter fallback 2D.

## Critérios de aceitação

- tabelas continuam legíveis no mobile;
- filtros não alteram o estado do jogo indevidamente;
- colunas respeitam o perfil do usuário;
- painel lateral preserva contexto;
- prancheta funciona com toque;
- acessibilidade cobre navegação principal;
- modo econômico reduz custo visual;
- telas vazias explicam como obter dados;
- testes e build continuam passando.
