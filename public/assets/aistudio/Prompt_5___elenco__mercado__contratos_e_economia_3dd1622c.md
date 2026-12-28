# Prompt 5 — elenco, mercado, contratos e economia

Trabalhe nos sistemas reais do Gestor FC 26. A interface pode ser reorganizada, mas as transações devem continuar passando pelo domínio, pelo ledger e pelas validações existentes.

## Elenco

Criar uma tabela configurável com:

- jogador;
- posição;
- idade;
- overall;
- potencial;
- forma;
- condição;
- fadiga;
- moral;
- jogos;
- gols;
- assistências;
- xG;
- xA;
- nota média;
- salário;
- valor de mercado;
- contrato restante;
- cláusula;
- foco de treino;
- status;
- compatibilidade tática.

Implementar busca, filtro, ordenação, colunas configuráveis, seleção, comparação e painel lateral.

## Mercado

Permitir encontrar e comparar:

- compras;
- empréstimos;
- jogadores livres;
- pré-contratos;
- jogadores com cláusula;
- jogadores listados;
- jogadores indicados pelo scout.

Calcular compatibilidade com base em dados existentes. Mostrar a explicação do cálculo.

A negociação deve respeitar:

- orçamento;
- salário;
- reputação;
- vontade do jogador;
- clube vendedor;
- contrato;
- idade;
- posição;
- necessidade;
- competição por vaga;
- regras de janela.

## Contratos

Consolidar:

- renovação;
- salário;
- duração;
- cláusula;
- bônus permitidos;
- pré-contrato;
- empréstimo;
- opção de compra;
- venda futura;
- vencimento;
- insatisfação.

Toda negociação aceita deve persistir termos, produzir eventos e registrar movimentações financeiras pareadas.

Não mostrar opções que o domínio ainda não suporta.

## Economia

Conectar:

- saldo;
- receitas;
- despesas;
- folha;
- bilheteria;
- patrocínio;
- premiações;
- transferências;
- instalações;
- base;
- comissão técnica;
- dívidas;
- projeções.

Criar alertas de caixa, folha, dívida, orçamento e compromisso futuro.

## Decisões financeiras

Criar dilemas reais:

- vender jogador importante para equilibrar o caixa;
- investir na base ou no time principal;
- aumentar ingresso e afetar público;
- contratar staff e reduzir orçamento;
- aceitar patrocinador com consequência reputacional;
- priorizar competição com maior premiação.

## Critérios de aceitação

- nenhuma operação altera saldo sem ledger;
- operações repetidas são idempotentes;
- transferências respeitam elenco e janela;
- contratos aparecem no dashboard antes do vencimento;
- orçamento não fica negativo sem regra explícita;
- perfil privado e fictício permanecem isolados;
- testes cobrem compras, vendas, empréstimos, cláusulas, salários, estornos e migração.
