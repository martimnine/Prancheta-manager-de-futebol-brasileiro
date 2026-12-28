# Prompt 4 — match engine, matchday, velocidade e calibração

Trabalhe sobre o motor de partida existente. Não substitua o motor por uma rolagem simples e não use IA generativa para determinar resultados.

## Objetivo

Fazer a partida refletir escalação, funções, instruções, atributos, fadiga, moral, clima, mando, adversário e contexto da competição.

## Variáveis a auditar

Verifique se têm efeito mensurável:

- formação;
- função;
- familiaridade;
- qualidade individual;
- força do setor;
- mentalidade;
- pressão;
- linha defensiva;
- largura;
- ritmo;
- transição;
- posse;
- fadiga;
- stamina;
- moral;
- coesão;
- mando;
- clima;
- estado do gramado;
- cartões;
- lesões;
- substituições;
- qualidade do adversário;
- momento da partida;
- importância do jogo.

Crie testes que comprovem que mudar uma decisão relevante altera a distribuição dos resultados sem tornar o resultado determinístico demais.

## Modos de partida

Manter quatro experiências:

- instantâneo;
- resumo;
- destaques;
- ao vivo.

Todos devem usar o mesmo resultado lógico quando recebem a mesma entrada, seed, estado e configuração. A apresentação pode variar, mas o motor não pode produzir resultados diferentes apenas porque o jogador escolheu assistir ou simular.

## Partida ao vivo

Permitir:

- mudança de mentalidade;
- alteração de formação;
- ajuste de pressão;
- mudança de linha;
- instrução ao adversário;
- substituição válida;
- reorganização após cartão vermelho;
- gestão de fadiga;
- pausa em momentos decisivos.

Validar goleiro, limite de substituições, jogadores suspensos, jogadores lesionados e jogadores fora da posição.

## Explicabilidade

Após cada partida, gerar explicações com base nos dados reais:

- onde houve superioridade;
- onde houve vulnerabilidade;
- como as chances foram criadas;
- como o adversário respondeu;
- qual ajuste alterou o jogo;
- quando a fadiga afetou o time;
- qual jogador foi decisivo.

Não escrever explicações que contradigam posse, xG, finalizações, gols ou eventos registrados.

## Calibração

Executar simulações longas e registrar:

- gols médios;
- taxa de empate;
- vitória em casa;
- vitória fora;
- viradas;
- goleadas;
- finalizações;
- xG;
- lesões;
- cartões;
- substituições;
- domínio dos clubes grandes;
- evolução de jogadores;
- falências;
- equilíbrio das ligas.

Criar um relatório automático para valores fora da faixa esperada.

## Critérios de aceitação

- mesma entrada e mesma seed produzem o mesmo resultado lógico;
- os quatro modos preservam o resultado lógico;
- instruções alteram o comportamento de forma testável;
- clima não quebra a ordem de consumo do RNG;
- substituições e cartões funcionam;
- relatório pós-jogo é causal;
- testes profundos e stress passam;
- calibração não mostra inflação ou domínio absurdo sem justificativa.
