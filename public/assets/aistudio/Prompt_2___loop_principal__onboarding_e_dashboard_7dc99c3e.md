# Prompt 2 — loop principal, onboarding e dashboard

Trabalhe no ZIP real do Gestor FC 26. Preserve os motores e os testes existentes.

## Objetivo

Tornar a carreira clara e divertida para alguém que abre o jogo pela primeira vez. O jogador deve saber o que fazer sem visitar várias telas para descobrir o próximo problema.

O ciclo principal é:

```text
analisar o clube
→ planejar treino e escalação
→ analisar o adversário
→ preparar a partida
→ acompanhar ou simular
→ interpretar o relatório
→ corrigir o plano
→ lidar com consequências
→ avançar a carreira
```

Cada sistema deve se conectar a esse ciclo.

## Onboarding jogável

Criar uma primeira semana guiada usando o motor real:

- selecionar formação;
- montar escalação;
- escolher treino;
- abrir relatório do adversário;
- iniciar primeira partida;
- fazer uma alteração durante o jogo;
- ler relatório pós-jogo;
- corrigir uma fraqueza;
- avançar até a próxima decisão.

Criar uma primeira janela de transferências com:

- identificar uma carência;
- buscar jogador;
- analisar custo;
- negociar;
- registrar o reforço;
- atualizar elenco e orçamento.

O tutorial deve desaparecer quando o jogador demonstrar domínio. Não bloquear uma carreira experiente.

## Dashboard

O dashboard deve mostrar, na primeira leitura:

- próximo jogo;
- adversário;
- dias de descanso;
- posição na tabela;
- forma recente;
- moral do elenco;
- confiança da diretoria;
- situação financeira;
- lesões e suspensões;
- contratos urgentes;
- objetivo atual;
- principal risco;
- decisão recomendada.

Criar uma central de decisões com prioridade, prazo, impacto e ação. Cada ação deve abrir um fluxo real.

## Avanço de calendário

Implementar opções claras:

- avançar um dia;
- avançar até o próximo evento importante;
- avançar até o jogo;
- simular partida;
- assistir destaques;
- acompanhar ao vivo.

O avanço inteligente deve parar antes de:

- jogo;
- coletiva;
- conversa urgente;
- lesão relevante;
- proposta;
- contrato expirando;
- decisão da diretoria;
- evento de carreira.

## Pós-jogo

O relatório deve responder:

- por que o resultado aconteceu;
- qual setor funcionou;
- qual setor falhou;
- qual jogador decidiu;
- qual jogador caiu de rendimento;
- como o adversário criou chances;
- qual foi o impacto na tabela;
- qual foi o impacto financeiro;
- como torcida, diretoria e elenco reagiram;
- qual treino é recomendado.

As explicações devem usar os dados reais da simulação.

## Critérios de aceitação

- jogador novo consegue completar a primeira semana;
- dashboard não aparece vazio quando existe carreira válida;
- ações possuem navegação funcional;
- decisões possuem consequência;
- onboarding não altera resultados indevidamente;
- avanço inteligente é determinístico;
- relatório pós-jogo não inventa fatos;
- saves antigos continuam migrando;
- testes existentes continuam passando;
- criar testes para onboarding, decisões pendentes e navegação.
