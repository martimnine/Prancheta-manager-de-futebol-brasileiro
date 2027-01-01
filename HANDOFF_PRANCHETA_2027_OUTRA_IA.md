# Handoff — Prancheta 2027 para continuidade em outra IA

## Instrução principal para a próxima IA

Leia este documento inteiro antes de agir. Ele reúne estado do projeto, regras do usuário e os três materiais necessários. Continue a preparação da edição sazonal 2027.0 aproveitando o que já foi feito, sem refazer trabalho consolidado nem gastar esforço/créditos em pesquisa paralela desnecessária. Se for editar o projeto, trabalhe em `D:\Prancheta\Pranche Antigravity` e faça mudanças mínimas, preserve 2026 e saves existentes, rode validações pertinentes e informe arquivos alterados e estado de commit/PR. Não faça commit nem PR sem autorização explícita.

O resultado atual é um corte documental de movimentações da Série A 2027 até 31/12/2026, não um elenco completo. O próximo agente deve usar o relatório como evidência e a conferência/CSV como insumos; itens sem pesquisa não significam permanência. Não elevar rumor, negociação ou retorno de empréstimo a permanência confirmada. O CSV é sobre elencos europeus; a conferência inclui divisões e equipes de todo o jogo. A autorização de pesquisa para a base inicial concentrou-se na Série A brasileira: não expandir silenciosamente pesquisa/implementação para Séries B/C/D ou ligas estrangeiras sem confirmar o escopo com Pablo.

## Estado conhecido do projeto

- A infraestrutura de temporada já está implementada: DataPacks privados coexistem por identidade e temporada (`id::season`), a edição ativa é selecionável e saves legados são preservados. O catálogo 2026 não pode ser rotulado artificialmente como 2027.
- Arquivos técnicos relevantes: `src/data/packs/storage.ts`, `src/components/game/DataPackModal.tsx`, `src/data/packs/privateRealCatalog.ts` e `src/data/packs/storage.test.ts`.
- A validação reportada anteriormente foi: 308/308 testes, TypeScript, build Vite e `validate:world` aprovados. Não houve mudança de código nesta etapa documental.
- O relatório de movimentações foi revisado e atualizado com a saída de André Carrillo, confirmada pelo ge em 31/12/2026. Ganso, Éverton Ribeiro, Tomás Cuello e William já estavam registrados. Yuri Alberto permanece fora dos movimentos confirmados porque o próprio checklist o marca como item a conferir.
- A lista de Série A 2027 no relatório contém os 20 clubes indicados pelo ge em 03/12/2026. A conferência mostra também divergências de divisões no banco atual e clube ausente do jogo (Novorizontino); tratar isso como auditoria separada de dados, não confundir com transações de mercado.

## Regras e preferências do usuário

- Manter foco em PC; mobile depois.
- Fazer mudanças mínimas e de maior impacto; não refatorar, alterar simulação, economia profunda ou calendário fora de autorização.
- Preservar a edição 2026, acrescentar 2027 selecionável e nunca substituir silenciosamente versões ou alterar saves existentes.
- Elencos privados devem usar jogadores reais. Se forem usados nomes genéricos, precisam ser inteiramente fictícios, sem correspondência individual óbvia com jogadores reais.
- A base 2027 começa com corte em 31/12/2026 e será atualizada mensalmente; não esperar a janela fechar para estruturar a edição.
- Registrar somente movimentações confirmadas, separar pendências/rumores e não inventar dados. Não confundir retorno contratual com permanência no elenco.
- O usuário pediu um Markdown único com tudo mais fácil de revisar.

## Próxima ação recomendada

Faça a reconciliação entre os materiais abaixo e o projeto apenas no escopo autorizado. Comece identificando, sem presumir, a estrutura atual dos dados privados e quais times/jogadores do CSV/conferência são realmente pertinentes ao próximo corte. Preserve fontes, datas e classe de evidência. Não substitua o catálogo 2026. Caso o pedido de Pablo agora seja para atualizar rosters europeus ou todas as divisões, confirme esse escopo antes de implementar; o simples envio do CSV não altera a restrição anterior da Série A.

## Metadados dos materiais incluídos

1. **Relatório consolidado 2027.0:** 426 linhas, aproximadamente 95,6 KB; corte 31/12/2026; 20 clubes da Série A. Inclui fontes, evidências curtas, lacunas e exclusões; não é elenco completo.
2. **Conferência do jogo 2027:** cerca de 25,8 KB; checklist que cobre divisões A–D e elencos nacionais/internacionais. “Sem pesquisa” é estado desconhecido, não confirmação de permanência. Usar as alegações como pistas para validar.
3. **CSV Europa 2027:** 2.676 linhas (cabeçalho + 2.675 registros), 201.779 bytes. Cabeçalho: `liga,clube,clube_novo,jogador,posicao,idade,nacionalidade,conferencia`. Os campos de conferência incluem status como “Já no jogo” e “Falta no jogo”; auditar antes de importar.

---

# Anexo A — Relatório consolidado de movimentações 2027.0
# Prancheta — Base privada Brasil 2027.0: movimentações

**Corte:** 31/12/2026. Este arquivo reúne em um único Markdown as movimentações apuradas para os 20 participantes da Série A 2027. Ele registra entradas, saídas, renovações e retornos reportados como concluídos ou confirmados até o corte; não é um elenco completo e não altera a base 2026.

**Critério:** anúncios dos clubes/destinos e reportagens que descrevem anúncio, assinatura ou conclusão. Rumores, sondagens e acordos ainda pendentes ficam nas seções de lacunas, não na tabela de movimentos. A posição só é informada quando a fonte a traz. “Retorno” confirma a volta contratual, não a permanência esportiva no clube.

**Cobertura:** Athletico-PR, Atlético-MG, Bahia, Corinthians, Coritiba, Cruzeiro, Flamengo, Fluminense, Fortaleza, Grêmio, Juventude, Mirassol, Novorizontino, Palmeiras, Red Bull Bragantino, Santos, São Paulo, Vasco, Vila Nova e Vitória. Os apontamentos do arquivo enviado pelo usuário foram usados como pistas; dados sem confirmação foram excluídos ou mantidos nas lacunas.

## Movimentações iniciais confirmadas

**Data de corte:** 31/12/2026  
**Escopo:** movimentações de entrada e saída reportadas como confirmadas para clubes participantes da Série A 2027. Esta tabela registra mudanças, não os elencos completos.

## Movimentações listadas

| Clube | Jogador | Posição | Movimento/status no corte | Fonte |
|---|---|---|---|---|
| Athletico-PR | Luan Cândido | Zagueiro | Entrada anunciada até 27/12 | [1] |
| Athletico-PR | Santos | Goleiro | Saída: contrato não renovado | [3] |
| Athletico-PR | Terán | Zagueiro | Saída: contrato não renovado | [3] |
| Athletico-PR | Gilberto dos Santos | Lateral-direito | Saída: retorna ao Palmeiras após empréstimo | [3] |
| Coritiba | Vinicius Eduardo | Zagueiro | Entrada anunciada até 27/12 | [1] |
| Grêmio | Bruno Rodrigues | Atacante | Entrada anunciada até 27/12 | [1] |
| Grêmio | Pavón | Atacante | Saída: voltou à Argentina para defender o Talleres | [1] |
| Juventude | Thiaguinho | Atacante | Entrada anunciada até 27/12 | [1] |
| Mirassol | Léo | Lateral | Entrada anunciada até 27/12 | [1] |
| Mirassol | Carlos Eduardo | Atacante | Saída para o Novorizontino | [1] |
| Mirassol | Neto Moura | Volante | Saída para o Novorizontino | [1] |
| Mirassol | Eduardo | Meia | Saída para o Novorizontino | [1] |
| Novorizontino | Jefferson Maciel | Zagueiro | Entrada anunciada até 27/12 | [1] |
| Novorizontino | Carlos Eduardo | Atacante | Entrada anunciada até 27/12 | [1] |
| Novorizontino | Lucas Ribeiro | Zagueiro | Entrada anunciada até 27/12 | [1] |
| Novorizontino | Marcelo Hermes | Lateral | Entrada anunciada até 27/12 | [1] |
| Novorizontino | Perotti | Atacante | Entrada anunciada até 27/12 | [1] |
| Novorizontino | Neto Moura | Volante | Entrada anunciada até 27/12 | [1] |
| Novorizontino | Eduardo | Meia | Entrada anunciada até 27/12 | [1] |
| Vila Nova | Kaká | Atacante | Entrada anunciada até 27/12 | [1] |
| Vila Nova | César Martins | Zagueiro | Entrada anunciada até 27/12 | [1] |
| Vila Nova | André Luís | Atacante | Entrada anunciada até 27/12 | [1] |
| Vila Nova | Lourenço | Meia | Entrada anunciada até 27/12 | [1] |
| Vila Nova | Eduardo Ribeiro | Lateral | Entrada anunciada até 27/12 | [1] |
| Vila Nova | Lucas Rodrigues | Zagueiro | Entrada anunciada até 27/12 | [1] |
| Vila Nova | Fabinho | Atacante | Entrada anunciada até 27/12 | [1] |
| Vila Nova | Mailton | Lateral-direito | Entrada anunciada por empréstimo do São Paulo em 31/12 | [2] |
| Corinthians | André | Volante | Saída: Napoli anunciou a contratação em 31/12 | [2] |
| Corinthians | André Carrillo | Meia | Saída ao fim do vínculo: avisado de que não permanecerá em 2027 | [4] |
| Vitória | Yuri Reis | — | Saída: clube anunciou que não renovará | [2] |
| Vitória | Darlan Dutra | — | Saída: clube anunciou que não renovará | [2] |
| Vitória | Riccieli | — | Saída: clube anunciou que não renovará | [2] |
| Vitória | Pochettino | — | Saída: clube anunciou que não renovará | [2] |
| Vitória | Walace | — | Saída: clube anunciou que não renovará | [2] |
| Vitória | Lucas Silva | — | Saída: clube anunciou que não renovará | [2] |
| Vitória | Nacho Laquintana | — | Saída: clube anunciou que não renovará | [2] |
| Vitória | Fabri | — | Saída anterior confirmada, conforme atualização de 31/12 | [2] |
| Vitória | Marinho | — | Saída anterior confirmada, conforme atualização de 31/12 | [2] |
| Vitória | Luan Cândido | — | Saída anterior confirmada, conforme atualização de 31/12 | [2] |
| Vitória | Osvaldo | — | Saída anterior confirmada, conforme atualização de 31/12 | [2] |

## Critério e lacunas

O ge informou em 28/12 que, até 27/12, sete clubes haviam oficializado 19 reforços. A relação acima reproduz esses 19 nomes e inclui a chegada de Mailton ao Vila Nova, noticiada em 31/12. O Lance também reportou a contratação de André pelo Napoli e as saídas anunciadas pelo Vitória; em 31/12, o ge confirmou que Carrillo não permanecerá no Corinthians em 2027.

As fontes consultadas são reportagens, não comunicados primários anexados de cada clube. Os status refletem o que cada reportagem descreve como anunciado ou confirmado. A lista não é um elenco completo nem afirma que os clubes ausentes não tiveram mudanças. Atualizações posteriores devem entrar em um novo corte 2027.x, sem apagar esta fotografia.

A venda de Viveros pelo Athletico-PR ao CSKA não foi incluída: a matéria do VGN dizia que o negócio estava em fase final, não concluído. Os 33 acordos encaminhados citados pelo ge também ficaram de fora porque ainda não haviam sido anunciados.

## Fontes

[1] [ge — Janela da Série A tem segundo menor volume de contratações da história; veja a lista (28/12/2026; balanço até 27/12)](https://ge.globo.com/gato-mestre/noticia/2026/12/28/janela-da-serie-a-tem-o-menor-volume-de-contratacoes-da-historia-veja-a-lista-de-reforcos.ghtml)

[2] [Lance! — Mercado da bola: principais movimentações de 31/12/2026](https://www.lance.com.br/futebol-nacional/mercado-da-bola-saiba-as-principais-movimentacoes-desta-quinta-feira-31-12.html)

[3] [VGN — Athletico libera três jogadores e busca goleiro para 2027 (07/12/2026)](https://www.vgnoticias.com.br/esportes/athletico-libera-tres-jogadores-e-busca-goleiro-para-2027/156090)

[4] [ge — Nove jogadores encerram contrato com o Corinthians; veja quem pode seguir em 2027 (31/12/2026)](https://ge.globo.com/futebol/times/corinthians/noticia/2026/12/31/nove-jogadores-encerram-contrato-com-o-corinthians-veja-quem-pode-seguir-em-2027.ghtml)



---

## Verificação complementar: Atlético-MG, Bahia e Cruzeiro


**Corte:** 31/12/2026. **Escopo:** elenco profissional masculino pertinente à Série A 2027. Incluo chegadas, saídas, renovações e retornos de empréstimo confirmados ou anunciados até o corte. Posições aparecem somente quando a fonte consultada as informa. Não tratei contratos antigos como prova de permanência em 2027.

## Critério de classificação

- **(1) Oficial:** comunicado ou publicação do clube/destino.
- **(2) Imprensa:** reportagem de veículo confiável que relata o anúncio ou a conclusão. Quando a reportagem descreve uma decisão que só produz efeito no encerramento do vínculo, o status foi escrito como fim de contrato/empréstimo, não como transferência já realizada para outro clube.
- Não há linhas (3): itens sem confirmação não entram nos findings; estão descritos em **Lacunas**.

## Movimentos confirmados

| Clube | Jogador | Posição (se informada) | Direção / tipo | Status exato no corte | Fonte / tipo | URL direta | Publicação | Evidência curta |
|---|---|---|---|---|---|---|---|---|
| Atlético-MG | Tomás Cuello | Atacante | Renovação | Contrato renovado até dezembro de 2029. | (1) Clube oficial | [Atlético-MG — anúncio](https://atletico.com.br/galo-renova-com-cuello-e-gabriel-delfim/) | 14/12/2026 | O clube informa que Cuello assinou novo vínculo até dezembro de 2029. |
| Atlético-MG | Gabriel Delfim | Goleiro | Renovação | Contrato renovado até dezembro de 2030. | (1) Clube oficial | [Atlético-MG — anúncio](https://atletico.com.br/galo-renova-com-cuello-e-gabriel-delfim/) | 14/12/2026 | O clube informa novo vínculo até dezembro de 2030. |
| Atlético-MG | Igor Gomes | Meio-campista | Saída — fim de contrato | Vínculo termina em 31/12/2026; o ge o aponta como sem contrato a partir dessa data. | (2) ge | [ge — situação contratual do elenco](https://ge.globo.com/futebol/times/atletico-mg/noticia/2026/12/07/veja-quem-fica-sem-contrato-e-quem-tem-vinculo-com-o-atletico-mg-para-2027.ghtml) | 07/12/2026; balanço atualizado em 31/12 | A reportagem afirma que, desde 31 de dezembro, Igor deixa de ser jogador do Atlético. |
| Atlético-MG | Tomás Pérez | Meio-campista | Saída — fim de empréstimo | Empréstimo termina em dezembro; o Atlético não exerce a opção de compra e o ge informa retorno ao Porto. | (2) ge | [ge — situação contratual do elenco](https://ge.globo.com/futebol/times/atletico-mg/noticia/2026/12/07/veja-quem-fica-sem-contrato-e-quem-tem-vinculo-com-o-atletico-mg-para-2027.ghtml) | 07/12/2026; balanço atualizado em 31/12 | A apuração diz que o Atlético não exercerá a opção e que o vínculo de empréstimo termina no fim de dezembro. |
| Atlético-MG | Thiago Borbas | Atacante | Saída — fim de empréstimo | Vínculo de empréstimo termina em 31/12/2026; a reportagem informa que o Bragantino é o clube proprietário e que a situação de permanência estava travada. | (2) ge | [ge — situação contratual do elenco](https://ge.globo.com/futebol/times/atletico-mg/noticia/2026/12/07/veja-quem-fica-sem-contrato-e-quem-tem-vinculo-com-o-atletico-mg-para-2027.ghtml) | 07/12/2026; balanço atualizado em 31/12 | O contrato de empréstimo foi firmado até o fim de dezembro, com opção de compra; não havia renovação confirmada. |
| Atlético-MG | Paulo Vitor | Volante | Saída — empréstimo ao Criciúma | Empréstimo acertado e anunciado pelo Criciúma; o jogador já treinava com o elenco catarinense. | (2) ge, noticiando anúncio do destino | [ge/Criciúma — retorno por empréstimo](https://ge.globo.com/sc/futebol/times/criciuma/noticia/2026/12/28/criciuma-anuncia-retorno-de-paulo-vitor-por-emprestimo-junto-ao-atletico-mg.ghtml) | 28/12/2026 | A matéria diz que Paulo Vitor está de volta ao Criciúma por empréstimo do Atlético. |
| Atlético-MG | Robert Santos | Meio-campista | Saída — transferência definitiva para o CRB | Transferência em definitivo confirmada; o CRB anunciou o jogador em 26/12. | (2) Terra/Jogada10 | [Terra — transferência para o CRB](https://www.terra.com.br/esportes/futebol/mercado-da-bola/atletico-libera-meia-atacante-mas-mantem-percentual-sobre-venda-futura,f8bb00ad2ebb1ff51fd12cba6f743d106c4ht4q3.html) | 26/12/2026 | A reportagem afirma que o Atlético acertou a transferência definitiva e que o CRB anunciou o reforço. |
| Atlético-MG | Júnior Santos | Atacante | Retorno de empréstimo — do Botafogo | Retorno do empréstimo ao Botafogo reportado; novo destino ainda não oficializado no corte. | (2) ge | [ge — retornos de empréstimo e futuro indefinido](https://ge.globo.com/futebol/times/atletico-mg/noticia/2026/12/17/cabe-no-seu-time-junior-santos-vera-e-menino-tem-futuro-indefinido-no-atletico-mg.ghtml) | 17/12/2026 | O ge inclui Júnior Santos entre os jogadores que retornam de empréstimo ao Atlético. |
| Atlético-MG | Cadu | Centroavante | Retorno de empréstimo — do Goiás | Retornou e foi reintegrado ao elenco do Atlético em 17/12; participaria do início da temporada e do Mineiro. | (2) Itatiaia | [Itatiaia — retorno e reintegração](https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-mineiro/atletico/atacante-retorna-de-emprestimo-e-e-reintegrado-ao-elenco-do-atletico/) | 17/12/2026 | A reportagem confirma que Cadu retornou do Goiás e já estava reintegrado. |
| Atlético-MG | João Marcelo | Centroavante | Retorno de empréstimo — do Shabab Al-Ahli | O Atlético recusou renovar o empréstimo; contrato termina em 31/12 e reapresentação foi marcada para 02/01/2027. | (2) O TEMPO | [O TEMPO — retorno ao Atlético](https://www.otempo.com.br/sports/atletico/2026/12/29/atletico-recusa-novo-emprestimo-e-joao-marcelo-retorna-ao-clube-para-ser-aproveitado-no-mineiro) | 29/12/2026 | A reportagem informa o fim do empréstimo em 31/12, a recusa da extensão e a reapresentação agendada. |
| Atlético-MG | Fausto Vera | Volante | Retorno de empréstimo — do River Plate | River não exerceu a opção de compra; o jogador retorna ao Atlético. Destino esportivo posterior ainda indefinido. | (2) O TEMPO | [O TEMPO — despedida do River e retorno](https://www.otempo.com.br/sports/atletico/2026/12/31/com-futuro-indefinido-no-atletico-fausto-vera-se-despede-do-river-plate) | 31/12/2026 | Publicada antes do corte, a matéria afirma que Vera retorna após o empréstimo e que o River não comprará o atleta. |
| Atlético-MG | Gabriel Menino | Volante | Retorno de empréstimo — do Santos | Santos iniciou os trâmites de saída e não renovará o empréstimo; retorno ao Atlético após o vínculo de 2026. | (2) ge | [ge/Santos — saída de Gabriel Menino](https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/11/santos-define-saida-de-gabriel-menino-lima-e-mais-tres-jogadores.ghtml) | 11/12/2026 | A matéria identifica Menino como emprestado pelo Atlético e entre os jogadores que deixam o Santos. |
| Atlético-MG | Maykon Jesus | Lateral-esquerdo | Retorno de empréstimo — do Novorizontino | Reapresentou-se na Cidade do Galo em 17/12, após empréstimo; foi incluído entre os atletas que iniciaram a preparação. | (2) O TEMPO e Itatiaia | [O TEMPO — retorno previsto](https://www.otempo.com.br/sports/atletico/2026/12/4/novorizontino-nao-chega-a-acordo-com-atletico-e-lateral-deve-retornar-ao-clube-em-2027) · [Itatiaia — reapresentação](https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-mineiro/atletico/atacante-retorna-de-emprestimo-e-e-reintegrado-ao-elenco-do-atletico/) | 04/12 e 17/12/2026 | O TEMPO informa que não houve acordo com o Novorizontino; Itatiaia lista Maykon entre os reapresentados em 17/12. |
| Bahia | Wagner Leonardo | Zagueiro | Entrada — contratação | Anunciado pelo Bahia; assinou até o fim de 2028. | (2) ge, noticiando anúncio oficial | [ge — contratação de Wagner Leonardo](https://ge.globo.com/ba/futebol/times/bahia/noticia/2026/12/28/bahia-anuncia-a-contratacao-de-wagner-leonardo-ex-gremio-e-vitoria.ghtml) | 28/12/2026 | O ge relata o anúncio do Bahia e o vínculo até dezembro de 2028. |
| Bahia | Fredi | Zagueiro | Renovação | Contrato renovado até dezembro de 2028. | (2) ge, noticiando anúncio do clube | [ge — renovação de Fredi](https://ge.globo.com/ba/futebol/times/bahia/noticia/2026/12/19/bahia-anuncia-renovacao-com-o-zagueiro-fredi.ghtml) | 19/12/2026 | A matéria informa que o Bahia anunciou a renovação do zagueiro. |
| Bahia | Léo Vieira | Goleiro | Renovação | Contrato renovado até o fim de 2027. | (2) ge, noticiando anúncio do clube | [ge — renovação de Léo Vieira](https://ge.globo.com/ba/futebol/times/bahia/noticia/2026/12/30/bahia-anuncia-renovacao-de-contrato-com-o-goleiro-leo-vieira.ghtml) | 30/12/2026 | O Bahia anunciou que o goleiro permanece até o fim de 2027. |
| Bahia | Nico Acevedo | Volante | Renovação | Novo vínculo até o fim de 2031. | (2) ge, reproduzindo nota oficial do Bahia | [ge — renovação de Acevedo](https://ge.globo.com/ba/futebol/times/bahia/noticia/2026/07/03/bahia-anuncia-renovacao-de-contrato-com-acevedo.ghtml) | 03/07/2026 | A nota oficial transcrita informa contrato até o final da temporada de 2031. |
| Bahia | Kayky | Atacante | Retorno de empréstimo — do Internacional | Retorno anunciado; reapresentação antecipada em 18/12 para integrar o sub-20 e disputar o Baiano de 2027. | (2) ge | [ge — planos do Bahia para Kayky](https://ge.globo.com/ba/futebol/times/bahia/noticia/2026/12/08/entenda-planos-do-bahia-para-kayky-que-retorna-apos-emprestimo-ao-internacional.ghtml) | 08/12/2026 | O ge confirmou o retorno e informou data de reapresentação, grupo e competição. |
| Bahia | Everton Ribeiro | Meia | Saída — fim de contrato, sem renovação | Último jogo pelo Bahia em 02/12; não continuaria em 2027, com contrato até o fim de 2026. | (2) ge | [ge — despedida de Everton Ribeiro](https://ge.globo.com/ba/futebol/times/bahia/noticia/2026/12/02/everton-ribeiro-recebe-homenagens-em-noite-de-despedida-do-bahia.ghtml) | 02/12/2026 | A reportagem registra a última partida e que o jogador não seguiria na próxima temporada. |
| Bahia | Ademir | Atacante | Saída — liberação/renúncia a renovação automática | Não fará parte do elenco de 2027; apesar de metas que ativavam renovação automática, o ge informa que abriria mão do contrato e seria liberado sem custos. Botafogo era apenas destino provável. | (2) ge | [ge — saída de Ademir](https://ge.globo.com/ba/futebol/noticia/2026/12/26/fora-dos-planos-ademir-nao-fica-no-bahia-em-2027-e-tem-botafogo-como-provavel-destino.ghtml) | 26/12/2026 | A reportagem confirma que não integraria o elenco de 2027 e seria liberado; não confirma o destino. |
| Bahia | Cristian “Kike” Olivera | Ponta | Saída — fim de empréstimo / sem compra | Bahia decidiu não mantê-lo em 2027; encerra o empréstimo ao fim da temporada e não houve exercício da opção de compra. | (2) ge | [ge — saídas de Kike Olivera e Everaldo](https://ge.globo.com/ba/futebol/times/bahia/noticia/2026/12/04/kike-olivera-e-everaldo-deixam-o-bahia-que-muda-elenco-para-2027.ghtml) | 04/12/2026 | A matéria confirma que o Bahia optou por não manter o atacante; o nome usado na cobertura é Kike Olivera. |
| Bahia | Everaldo | Centroavante | Saída — fim de empréstimo | Empréstimo termina ao fim da temporada; não está nos planos para 2027. | (2) ge | [ge — saídas de Kike Olivera e Everaldo](https://ge.globo.com/ba/futebol/times/bahia/noticia/2026/12/04/kike-olivera-e-everaldo-deixam-o-bahia-que-muda-elenco-para-2027.ghtml) | 04/12/2026 | O ge informa que Everaldo encerra o vínculo de empréstimo e não seguirá. |
| Bahia | Willian José | Centroavante | Saída — fim de contrato, sem renovação | Não terá contrato renovado para 2027; vínculo termina em dezembro de 2026. | (2) ge | [ge — saídas de Kike Olivera e Everaldo](https://ge.globo.com/ba/futebol/times/bahia/noticia/2026/12/04/kike-olivera-e-everaldo-deixam-o-bahia-que-muda-elenco-para-2027.ghtml) | 04/12/2026 | A matéria afirma que Willian José também não terá o contrato renovado. |
| Bahia | Lautaro López | Volante | Saída — fim de contrato/empréstimo, sem renovação | Bahia decidiu não renovar; contrato terminava em 31/12/2026. Deixa o clube sem ter estreado. | (2) ge | [ge — decisão sobre Lautaro López](https://ge.globo.com/ba/futebol/times/bahia/noticia/2026/12/30/bahia-renova-contrato-do-volante-argentino-lautaro-lopez.ghtml) | 30/12/2026; atualizado em 31/12 | O ge corrigiu a informação inicial: o volante não seguiria e tinha contrato até o fim de 2026. |
| Cruzeiro | William | Lateral-direito | Renovação | Contrato renovado por uma temporada, até o fim de 2027. | (2) ge, relatando oficialização | [ge — renovação de William e saída de Fagner](https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/12/10/cruzeiro-renova-contrato-de-william-e-oficializa-saida-de-fagner.ghtml) | 10/12/2026 | O Cruzeiro oficializou a renovação por mais uma temporada. |
| Cruzeiro | Lucas Villalba | Zagueiro | Renovação | Contrato estendido até o fim de 2028. | (2) O TEMPO, relatando publicação do Cruzeiro | [O TEMPO — renovação de Villalba](https://www.otempo.com.br/sports/cruzeiro/2026/12/15/cruzeiro-renova-contrato-de-lucas-villalba) | 15/12/2026 | A reportagem diz que o Cruzeiro oficializou a renovação em suas redes sociais. |
| Cruzeiro | Fagner | Lateral-direito | Saída — não renovação | Cruzeiro oficializou a saída; contrato não renovado para 2027. | (2) ge, relatando oficialização do clube | [ge — renovação de William e saída de Fagner](https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/12/10/cruzeiro-renova-contrato-de-william-e-oficializa-saida-de-fagner.ghtml) | 10/12/2026 | O clube publicou despedida e confirmou o adeus do lateral. |
| Cruzeiro | Bruno Rodrigues | Atacante | Saída — fim de passagem e assinatura com o Grêmio | Anunciado pelo Grêmio, com contrato até o fim de 2029; encerra a segunda passagem pelo Cruzeiro, onde estava emprestado pelo Palmeiras. | (2) ge, noticiando anúncio do destino | [ge — anúncio de Bruno Rodrigues pelo Grêmio](https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/12/22/anunciado-pelo-gremio-bruno-rodrigues-desabafa-cruzeiro-nao-me-quis.ghtml) | 22/12/2026 | A reportagem informa que o Grêmio anunciou o atacante e que ele assinou por três temporadas. |
| Cruzeiro | Matías Viña | Lateral-esquerdo | Saída/retorno — Flamengo após empréstimo | Cruzeiro oficializou a saída; retorna ao Flamengo ao fim do empréstimo, após não haver acordo para permanência. | (2) ge, reproduzindo nota do Cruzeiro | [ge — saída de Matías Viña](https://ge.globo.com/mg/futebol/noticia/2026/12/29/cruzeiro-oficializa-saida-de-matias-vina-que-retorna-ao-flamengo.ghtml) | 29/12/2026 | A matéria reproduz agradecimento do Cruzeiro e confirma retorno ao Flamengo. |
| Cruzeiro | Walace | Volante | Retorno de empréstimo — do Vitória | Empréstimo ao Vitória terminou; reportagem confirma retorno ao Cruzeiro. Futuro no elenco não definido, e o clube buscava novo destino. | (2) ge | [ge — retornos de empréstimo](https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/12/27/com-gabigol-e-outros-emprestados-de-volta-cruzeiro-tera-futuros-a-definir-para-2027.ghtml) | 27/12/2026 | O ge afirma que Walace retorna e informa que não deve ser reintegrado ao elenco. |
| Cruzeiro | Chico da Costa | Atacante | Retorno de empréstimo — do Fortaleza | Retornou ao Cruzeiro após empréstimo; clube autorizou busca por novo destino. | (2) ge | [ge — retornos de empréstimo](https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/12/27/com-gabigol-e-outros-emprestados-de-volta-cruzeiro-tera-futuros-a-definir-para-2027.ghtml) | 27/12/2026 | A reportagem informa que voltou após empréstimo ao Fortaleza e teve aval para buscar outro clube. |
| Cruzeiro | Japa | Volante | Retorno de empréstimo — do Mirassol | Retorno ao Cruzeiro para avaliação e possível utilização no início do Mineiro. | (2) ge | [ge — retornos de empréstimo](https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/12/27/com-gabigol-e-outros-emprestados-de-volta-cruzeiro-tera-futuros-a-definir-para-2027.ghtml) | 27/12/2026 | O ge inclui Japa entre os jogadores que retornam após empréstimo e podem ter chance no Estadual. |
| Cruzeiro | Murilo Rhikman | Meio-campista | Retorno de empréstimo — do Sport | Retornou ao Cruzeiro; futuro seria avaliado. A reportagem informa que treinava com a base desde o início de dezembro. | (2) ge | [ge — retornos de empréstimo](https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/12/27/com-gabigol-e-outros-emprestados-de-volta-cruzeiro-tera-futuros-a-definir-para-2027.ghtml) | 27/12/2026 | A matéria identifica Murilo como emprestado ao Sport e de volta ao Cruzeiro. |
| Cruzeiro | Rodriguinho | Meio-campista | Retorno de empréstimo — do Fortaleza | Retornou ao Cruzeiro e poderia ser avaliado no início do Mineiro. | (2) ge | [ge — retornos de empréstimo](https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/12/27/com-gabigol-e-outros-emprestados-de-volta-cruzeiro-tera-futuros-a-definir-para-2027.ghtml) | 27/12/2026 | O ge relata o retorno após passagem pelo Fortaleza e a possibilidade de utilização no Estadual. |

## Lacunas por clube

### Atlético-MG

- O empréstimo de Júnior Santos ao Juventude estava em tratativas avançadas, mas a reportagem do ge de 29/12 ainda dizia que as partes pretendiam fechar o negócio no dia seguinte. Não localizei anúncio ou confirmação de conclusão até o corte; por isso, só registrei o retorno do Botafogo.
- A saída de Dudu, eventual transferência de Gustavo Scarpa e uma nova negociação para Fausto Vera ou Gabriel Menino não estavam concluídas nas fontes consultadas. Também não converti interesses em transferências.
- Não encontrei contratação de jogador anunciada para 2027 até o corte. Cadu Santoro, citado nos balanços como nova contratação, é dirigente, não jogador, e ficou fora da tabela.

### Bahia

- Kanu havia sido aprovado em exames e iria assinar pelo São Paulo, mas o ge informou em 30/12 que o anúncio só ocorreria após 01/01/2027. A contratação não entra como concluída até o corte.
- Bruno Gomes era alvo do Bahia, mas o ge reportou acordo encaminhado/apalavrado sem assinatura; excluído.
- A venda de Gabriel Xavier ao Shenzhen Peng City ainda aparecia como “perto de confirmar” em 09/12. Não localizei confirmação de conclusão até 31/12; excluído.
- Cauly podia retornar do empréstimo ao São Paulo, mas a permanência/retorno ainda era descrita como possibilidade. Não incluído.
- A saída de Ademir do Bahia foi reportada como definida; seu destino ao Botafogo era apenas provável, portanto não está registrado como contratação do Botafogo.

### Cruzeiro

- A extensão do empréstimo de Gabigol ao Santos tinha bases acertadas, mas a reportagem de 31/12 ainda dizia que faltava anúncio oficial. Não registrei nova cessão nem permanência em definitivo.
- Não encontrei contratação de jogador anunciada pelo Cruzeiro até o corte. Lorenzo e Kauã Prates apareciam como alvos/negociações, sem conclusão.

## Referências de contexto e verificação

- [ge — balanço do Atlético-MG para 2027, atualizado em 31/12](https://ge.globo.com/futebol/times/atletico-mg/noticia/2026/12/04/contratacoes-do-atletico-mg-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml)
- [ge — balanço do Bahia para 2027, atualizado em 30/12](https://ge.globo.com/ba/futebol/times/bahia/noticia/2026/12/04/contratacoes-do-bahia-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml)
- [ge — balanço do Cruzeiro para 2027, atualizado em 21/12](https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/12/04/contratacoes-do-cruzeiro-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml)
- [CartaCapital/Esporte News Mundo — mercado do Atlético-MG em 31/12](https://www.cartacapital.com.br/esporte/o-mercado-do-atletico-mg-ate-aqui-cinco-saidas-definidas-e-nenhum-reforco/)
- [CartaCapital/Esporte News Mundo — mercado do Cruzeiro em 31/12](https://www.cartacapital.com.br/esporte/o-mercado-do-cruzeiro-ate-aqui-tres-saidas-duas-renovacoes-e-busca-por-defensores/)



---

## Verificação complementar: Flamengo, Fluminense e Fortaleza


**Corte:** 31/12/2026. **Escopo:** somente Flamengo, Fluminense e Fortaleza; futebol masculino/profissional e retornos que afetem a composição do elenco. Não tratei rumores, sondagens, negociações abertas, acordos apenas encaminhados ou vigência de contrato antigo como prova de permanência. “Confirmado” descreve o ato reportado (assinatura, cessão, saída, retorno), não garante que o atleta será aproveitado em 2027.

**Critérios da coluna Classe:** (1) fonte oficial do clube/destino; (2) reportagem de veículo confiável que relata anúncio ou conclusão; itens não confirmados não entram na tabela. A posição aparece somente quando foi informada na fonte citada. A data indicada é a de publicação da fonte citada; evidência resume o texto que foi aberto e conferido.

## Movimentos verificados

| Clube | Jogador | Posição (se informada) | Direção / tipo | Status exato até o corte | Classe; fonte e data | Evidência curta |
|---|---|---|---|---|---|---|
| Flamengo | Vitão | Zagueiro | Entrada / contratação | Apresentado como reforço; contratação noticiada como concluída | (2) [ge, 09/01/2026](https://ge.globo.com/futebol/times/flamengo/noticia/2026/01/09/vitao-e-apresentado-a-partir-do-momento-que-o-flamengo-quer-te-contratar-e-dificil-pensar-outra-coisa.ghtml) | O clube o apresentou e o jogador falou sobre sua chegada. |
| Flamengo | Andrew | Goleiro | Entrada / contratação | Contratação acertada e liberação imediata noticiada | (2) [ge, 12/01/2026](https://ge.globo.com/futebol/times/flamengo/noticia/2026/01/12/gil-vicente-aceita-liberacao-imediata-e-flamengo-acerta-a-contratacao-do-goleiro-andrew.ghtml) | Reportagem informa acerto com o Gil Vicente para liberação imediata. |
| Flamengo | Lucas Paquetá | Meia | Entrada / contratação | Anunciado pelo Flamengo | (2) [ge, 28/01/2026](https://ge.globo.com/futebol/times/flamengo/noticia/2026/01/28/flamengo-anuncia-a-contratacao-de-lucas-paqueta.ghtml) | O levantamento de mercado atualizado do ge registra que o clube anunciou a contratação. |
| Flamengo | Matías Viña | Lateral-esquerdo | Saída / empréstimo ao River Plate | Cedido ao River Plate por uma temporada no início de 2026 | (2) [ge, 04/01/2026](https://ge.globo.com/futebol/times/flamengo/noticia/2026/01/04/flamengo-empresta-vina-ao-river-por-quase-r-3-milhoes-veja-detalhes-do-negocio.ghtml) | A reportagem relata empréstimo por um ano. |
| Flamengo | Matías Viña | Lateral-esquerdo | Saída / empréstimo ao Cruzeiro | Emprestado ao Cruzeiro desde o fim de setembro; negociação para permanência não concluída | (2) [ge, 17/12/2026](https://ge.globo.com/futebol/times/flamengo/noticia/2026/12/17/vina-nao-chega-a-acordo-com-cruzeiro-e-encaminha-retorno-ao-flamengo.ghtml) | O ge informa cessão ao Cruzeiro e que divergência salarial impediu acordo. |
| Flamengo | Matías Viña | Lateral-esquerdo | Retorno de empréstimo | Retornará ao Flamengo em 2027; futuro no elenco sujeito à avaliação da comissão técnica | (2) [ge, 17/12/2026](https://ge.globo.com/futebol/times/flamengo/noticia/2026/12/17/vina-nao-chega-a-acordo-com-cruzeiro-e-encaminha-retorno-ao-flamengo.ghtml) | O retorno é reportado, mas não há confirmação de permanência/aproveitamento. |
| Flamengo | Michael | Atacante | Saída / rescisão | Contrato rescindido em comum acordo | (1) [Flamengo, 30/01/2026](https://www.flamengo.com.br/noticias/futebol/flamengo-e-michael-rescindem-contrato-em-comum-acordo) | Nota do clube informa rescisão na sexta-feira (30). |
| Flamengo | Allan | Volante | Saída / empréstimo ao Corinthians | Emprestado até 31/12/2026, com opção de compra de € 2 milhões | (1) [Corinthians, 11/02/2026](https://www.corinthians.com.br/noticias/corinthians-contrata-meio-campista-allan) | O clube de destino anunciou cessão temporária e opção. |
| Flamengo | Allan | Volante | Retorno de empréstimo | Retorna ao Flamengo após o Corinthians não exercer a opção; aguardará avaliação da nova comissão | (2) [ge, 31/12/2026](https://ge.globo.com/futebol/times/flamengo/noticia/2026/12/31/de-allan-a-vina-veja-os-jogadores-que-retornam-ao-flamengo-em-2027.ghtml) | Retorno confirmado; permanência/aproveitamento em 2027 não está definido. |
| Flamengo | Juan Sayago | Meia | Renovação de empréstimo | Flamengo renovou por mais um ano o empréstimo originalmente feito junto ao River Plate; assinatura em 26/12 | (1) [Flamengo, 26/12/2026](https://www.flamengo.com.br/noticias/futebol-de-base/flamengo-renova-emprestimo-de-sayago-ate-2027) | Comunicado informa extensão da cessão e manutenção das condições do acordo. |
| Flamengo | Bruno Henrique | Atacante | Renovação | Novo vínculo até dezembro de 2027 | (1) [Flamengo, 04/05/2026](https://www.flamengo.com.br/noticias/futebol/bruno-henrique-renova-contrato-com-o-flamengo-ate-o-fim-de-2027) | Nota registra renovação oficial até dezembro de 2027. |
| Flamengo | Danilo | Zagueiro | Renovação | Novo vínculo até dezembro de 2027 | (1) [Flamengo, 28/10/2026](https://www.flamengo.com.br/noticias/futebol/danilo-renova-contrato-com-o-flamengo-ate-dezembro-de-2027) | Clube declara ter oficializado a renovação e informa a validade. |
| Flamengo | Éverton Cebolinha | Atacante | Saída / transferência | Saída para o Santos acordada pelo clube e atleta | (1) [Flamengo, 09/09/2026](https://www.flamengo.com.br/noticias/futebol/flamengo-anuncia-saida-de-everton-cebolinha-para-o-santos-1) | Nota confirma transferência ao Santos após solicitação do atleta. |
| Flamengo | Dyogo Alves | Goleiro | Saída / fim de contrato sem renovação | Não terá contrato renovado; deixa o clube ao fim da temporada, vínculo expirando em 31/12/2026 | (2) [UOL, 31/12/2026](https://www.uol.com.br/esporte/futebol/ultimas-noticias/2026/12/31/apenas-um-sobrevivente-do-ninho-ainda-esta-no-flamengo-e-nao-como-jogador.ghtm) | Reportagem informa a decisão de não renovar e que o goleiro se despediu na rodada final. Não localizei comunicado oficial do Flamengo. |
| Flamengo | Pedro Henrique | Volante | Retorno de empréstimo | Retorna para treinar com o elenco principal e ser observado pela comissão técnica | (2) [ge, 31/12/2026](https://ge.globo.com/futebol/times/flamengo/noticia/2026/12/31/de-allan-a-vina-veja-os-jogadores-que-retornam-ao-flamengo-em-2027.ghtml) | Reportagem diz que o atleta de 18 anos estava emprestado ao Paysandu e retornará ao Ninho. |
| Flamengo | Carlinhos | Atacante | Saída / fim de contrato; sem retorno do empréstimo | Não retorna ao Flamengo; contrato encerra em dezembro e defenderá o Ceará em 2027 | (2) [ge, 31/12/2026](https://ge.globo.com/futebol/times/flamengo/noticia/2026/12/31/de-allan-a-vina-veja-os-jogadores-que-retornam-ao-flamengo-em-2027.ghtml) | O ge informa fim do vínculo e destino seguinte; não se presume permanência a partir do contrato antigo. |
| Flamengo | Wallace Yan | Atacante | Saída / venda definitiva | Transferência ao Red Bull Bragantino concluída e comunicada pelo Flamengo em 02/09 | (1) [Flamengo, 02/09/2026](https://www.flamengo.com.br/flamengo/noticias/futebol/flamengo-e-red-bull-bragantino-fecham-acordo-por-wallace-yan) | O clube declara que concluiu a negociação; a tentativa anterior de janeiro foi suspensa e não é tratada como concluída. |
| Flamengo | Rayan Lucas | Volante | Saída / transferência definitiva | Transferência ao Alverca concluída; Flamengo manteve 50% dos direitos econômicos | (1) [Flamengo, 08/08/2026](https://www.flamengo.com.br/noticias/futebol/rayan-lucas-e-negociado-com-o-alverca-de-portugal) | Comunicado oficial afirma que a transferência foi concluída. |
| Flamengo | Joaquín Freitas | — | Entrada / contratação | Chegada ao clube entre os reforços da janela de meio de ano | (2) [ge, 12/09/2026](https://ge.globo.com/futebol/times/flamengo/noticia/2026/09/12/balanco-da-janela-do-flamengo-tem-interesse-em-astros-dupla-de-reforcos-e-polemica-com-plata.ghtml) | Balanço do ge inclui Freitas entre os reforços que chegaram. |
| Flamengo | Anthony Valencia | — | Entrada / contratação | Chegada ao clube entre os reforços da janela de meio de ano | (2) [ge, 12/09/2026](https://ge.globo.com/futebol/times/flamengo/noticia/2026/09/12/balanco-da-janela-do-flamengo-tem-interesse-em-astros-dupla-de-reforcos-e-polemica-com-plata.ghtml) | Balanço do ge registra Valencia entre os dois reforços. |
| Fluminense | Jefferson Savarino | Meia-atacante | Entrada / contratação definitiva | Contratado em definitivo até o fim de 2029 | (1) [Fluminense, 22/01/2026](https://www.fluminense.com.br/noticia/fluminense-acerta-a-contratacao-de-jefferson-savarino) | Clube informa exames, assinatura e validade do contrato. |
| Fluminense | Jemmes | Zagueiro | Entrada / contratação | Reforço vindo do Mirassol, contrato até 2030 | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | Balanço de fechamento da janela o classifica entre as seis contratações confirmadas e informa contrato até 2030. |
| Fluminense | Guilherme Arana | Lateral-esquerdo | Entrada / contratação | Chegada como reforço para a temporada 2026 | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | Balanço de janela registra sua chegada ao elenco. |
| Fluminense | Julián Millán | Zagueiro | Entrada / contratação | Contratação concluída; contrato até 2029 | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | Balanço da janela o inclui como reforço e descreve a assinatura até 2029. |
| Fluminense | Rodrigo Castillo | Atacante | Entrada / contratação definitiva | Contratado em definitivo até o fim de 2030 | (1) [Fluminense, 03/03/2026](https://www.fluminense.com.br/noticia/fluminense-acerta-a-contratacao-de-rodrigo-castillo) | Anúncio informa apresentação, exames e assinatura em definitivo. |
| Fluminense | Alisson | Volante | Entrada / empréstimo | Empréstimo do São Paulo; operação reportada como confirmada na janela | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | Balanço relata empréstimo sem custo, com opção de compra fixada. |
| Fluminense | Hulk | Atacante | Entrada / contratação definitiva | Assinou em definitivo até 31/12/2027; liberado pelo Atlético-MG sem custos | (1) [Fluminense, 05/05/2026](https://www.fluminense.com.br/noticia/hulk-no-fluminense) | Comunicado oficial confirma contratação, assinatura e início de disponibilidade a partir da janela seguinte. |
| Fluminense | Santi Moreno | Atacante | Saída / empréstimo ao Dallas FC | Emprestado até o fim de 2026 | (1) [Fluminense, 27/03/2026](https://fluminense.com.br/noticia/nota-oficial-santi-moreno) | Nota oficial informa cessão e validade até dezembro. |
| Fluminense | Santi Moreno | Atacante | Renovação de empréstimo | Cessão ao Dallas FC prorrogada até o fim de 2027 | (2) [ge, 08/12/2026](https://ge.globo.com/futebol/times/fluminense/noticia/2026/12/08/fluminense-estende-emprestimo-de-santi-moreno-ao-dallas-fc-ate-o-fim-de-2027.ghtml) | Reportagem relata extensão do período de empréstimo. |
| Fluminense | Keno | Atacante | Saída / empréstimo | Cedido ao Coritiba até o fim de 2026 | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | Balanço da janela registra o empréstimo e prazo. |
| Fluminense | Everaldo | Atacante | Saída / empréstimo | Emprestado/retornou ao Bahia até o fim de 2026 | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | Balanço descreve a cessão ao Bahia até o encerramento do ano. |
| Fluminense | Fuentes | Posição não informada na fonte citada | Saída / empréstimo | Emprestado ao Fortaleza até o fim de 2026, com opção de compra | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | Balanço de janela informa prazo e opção de compra. |
| Fluminense | Lavega | Atacante | Saída / empréstimo ao Coritiba | Cedido ao Coritiba no início da temporada | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | Balanço da janela registra a saída por empréstimo. |
| Fluminense | Lavega | Atacante | Retorno de empréstimo | Voltou após o Coritiba não exercer direito de compra; próximos passos indefinidos | (2) [ge, 13/12/2026](https://ge.globo.com/futebol/times/fluminense/noticia/2026/12/13/lavega-retorna-ao-fluminense-que-estuda-futuro-do-jogador-saiba-possibilidades.ghtml) | A reportagem confirma que a opção não foi exercida e que o jogador retornou. |
| Fluminense | Rubén Lezcano | Meia-atacante | Saída / empréstimo ao Olimpia | Empréstimo ao Olimpia encerrou em dezembro; o atleta não permanecerá no clube paraguaio | (2) [ge, 29/12/2026](https://ge.globo.com/futebol/times/fluminense/noticia/2026/12/29/lezcano-retorna-de-emprestimo-do-olimpia-mas-futuro-no-fluminense-esta-indefinido.ghtml) | Reportagem confirma fim da cessão e que não ficará no Olimpia. |
| Fluminense | Rubén Lezcano | Meia-atacante | Retorno de empréstimo | Retorna ao Fluminense; apresentação ao elenco ainda não garantida e futuro indefinido | (2) [ge, 29/12/2026](https://ge.globo.com/futebol/times/fluminense/noticia/2026/12/29/lezcano-retorna-de-emprestimo-do-olimpia-mas-futuro-no-fluminense-esta-indefinido.ghtml) | O ge confirma retorno, sem indicar reapresentação ou aproveitamento certos. |
| Fluminense | Lima | Meia | Retorno de empréstimo | Não será comprado pelo Santos; reapresentação ao Fluminense reportada | (2) [ge, 08/12/2026](https://ge.globo.com/futebol/times/fluminense/noticia/2026/12/08/santos-nao-exerce-opcao-de-compra-e-lima-deve-se-reapresentar-ao-fluminense.ghtml) | O Santos não exerceu a opção; retorno foi noticiado como esperado/reapresentação. |
| Fluminense | Germán Cano | Atacante | Renovação | Novo vínculo por seis meses, até o meio de 2027; renovação anunciada | (2) [ge, 27/11/2026](https://ge.globo.com/futebol/times/fluminense/noticia/2026/11/27/fluminense-anuncia-renovacao-com-cano-ate-meio-de-2027.ghtml) | Reportagem relata anúncio e prazo do contrato. |
| Fluminense | Wesley Natã | Posição não informada na fonte citada | Renovação | Novo contrato até 2030 | (2) [ge, 27/11/2026](https://ge.globo.com/futebol/times/fluminense/noticia/2026/11/27/fluminense-renova-com-wesley-nata-ate-2030.ghtml) | Notícia relata assinatura de extensão contratual até 2030. |
| Fluminense | Thiago Silva | Zagueiro | Saída / rescisão | Deixou o clube no início de 2026 após rescisão, segundo o balanço da janela | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | O balanço afirma que rescindiu com seis meses restantes. |
| Fluminense | Thiago Silva | Zagueiro | Retorno / nova contratação | Retornou e assinou até dezembro de 2026 | (1) [Fluminense, 22/06/2026](https://www.fluminense.com.br/noticia/algumas-historias-nunca-vao-ter-fim-thiago-silva-esta-de-volta-ao-fluminense) | Anúncio oficial informa retorno e assinatura. |
| Fluminense | Thiago Silva | Zagueiro | Renovação | Novo vínculo até 31/12/2027 | (1) [Fluminense, 27/11/2026](https://www.fluminense.com.br/noticia/o-monstro-fica-fluminense-renova-contrato-com-thiago-silva) | O clube confirma renovação por mais uma temporada. |
| Fluminense | Paulo Henrique Ganso | Meia | Saída / fim de contrato sem renovação | Não aceitou proposta de renovação; Fluminense oficializou a saída em dezembro | (2) [ge, 11/12/2026](https://ge.globo.com/futebol/times/fluminense/noticia/2026/12/11/fluminense-oficializa-saida-de-ganso.ghtml) | Reportagem informa despedida oficial após não haver acordo. |
| Fluminense | Riquelme Felipe | Meia-atacante | Saída / venda | Venda ao Red Bull Bragantino confirmada por reportagem de 31/12; negociação reportada por 8,5 milhões de dólares/80% dos direitos | (2) [ge, 31/12/2026](https://ge.globo.com/futebol/times/fluminense/noticia/2026/12/31/veja-quanto-o-fluminense-recebera-pela-venda-de-riquelme-ao-bragantino.ghtml); [O Dia, 31/12/2026](https://odia.ig.com.br/esporte/fluminense/2026/12/7336156-com-ultimo-dia-de-2026-veja-quem-deixa-o-fluminense.html) | Reportagens no dia do corte tratam a venda como feita, não apenas rumor; não localizei comunicado oficial do clube. |
| Fluminense | Renê | — | Renovação | Renovação no início de 2026 listada no balanço da janela | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | O balanço enumera Renê entre cinco contratos renovados; não especifica a vigência. |
| Fluminense | Samuel Xavier | — | Renovação | Renovação no início de 2026 listada no balanço da janela | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | O balanço enumera Samuel Xavier entre cinco contratos renovados; não especifica a vigência. |
| Fluminense | Fábio | — | Renovação | Renovação no início de 2026 listada no balanço da janela | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | O balanço enumera Fábio entre cinco contratos renovados; não especifica a vigência. |
| Fluminense | Kevin Serna | — | Renovação | Renovação no início de 2026 listada no balanço da janela | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | O balanço enumera Kevin Serna entre cinco contratos renovados; não especifica a vigência. |
| Fluminense | Martinelli | — | Renovação | Renovação no início de 2026 listada no balanço da janela | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | O balanço enumera Martinelli entre cinco contratos renovados; não especifica a vigência. |
| Fluminense | Wallace Davi | Posição não informada na fonte citada | Saída / operação de transferência | Deixou o Fluminense como parte da operação envolvendo Savarino e Botafogo | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | Balanço relata sua saída no negócio envolvendo Savarino. |
| Fluminense | Thiago Santos | Volante | Saída / transferência | Deixou o Fluminense rumo ao Coritiba | (2) [Lance, 28/03/2026](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html) | Balanço de janela informa a mudança de clube. |
| Fortaleza | Pierre | Meio-campista / volante (fonte usa ambos) | Entrada / aquisição definitiva | Adquirido em definitivo do Tombense até 31/12/2029 | (1) [Fortaleza, 04/01/2026](https://fortaleza1918.com.br/fortaleza-adquire-meio-campista-pierre-de-forma-definitiva-ate-2029/) | Comunicado confirma aquisição definitiva e duração do vínculo. |
| Fortaleza | Pedro Henrique | Atacante | Entrada / contratação | Contratado até o fim de 2027; vínculo previsto para começar em 20/07/2026 | (1) [Fortaleza, 25/06/2026](https://fortaleza1918.com.br/fortaleza-contrata-pedro-henrique-como-novo-atacante/) | Anúncio oficial informa posição, prazo e início do vínculo. |
| Fortaleza | Kaio Henrique | Lateral-esquerdo | Entrada / contratação definitiva | Contratado em definitivo até 30/06/2028 | (1) [Fortaleza, 27/08/2026](https://fortaleza1918.com.br/fortaleza-contrata-kaio-henrique-como-novo-lateral-esquerdo/) | Comunicado informa posição e vínculo. |
| Fortaleza | Juan Cantillo | Atacante | Entrada / contratação definitiva | Contratado em definitivo até dezembro de 2027 | (1) [Fortaleza, 15/09/2026](https://fortaleza1918.com.br/juan-cantillo-e-o-novo-atacante-do-fortaleza/) | Anúncio oficial confirma contratação, posição e prazo. |
| Fortaleza | Matheus Pereira | Meio-campista | Retorno de empréstimo | Reapresentou-se para a pré-temporada após empréstimo ao Corinthians; contrato reportado até o fim de 2027 | (2) [ge, 30/12/2026](https://ge.globo.com/ce/futebol/times/fortaleza/noticia/2026/12/30/a-pedido-de-vojvoda-matheus-pereira-se-reapresenta-e-vira-pilar-do-fortaleza-para-2027.ghtml) | Reportagem confirma reapresentação e retorno; não é contratação nova. |
| Fortaleza | Kauan Rodrigues | — | Retorno de empréstimo | Listado pelo ge entre os retornos ao Fortaleza para 2027 | (2) [ge Fortaleza, atualizado em 31/12/2026](https://ge.globo.com/ce/futebol/times/fortaleza/noticia/2026/12/04/contratacoes-do-fortaleza-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | O ge o coloca na seção “Retornaram”. |
| Fortaleza | Lucas Sasha | Volante | Renovação | Contrato renovado até o fim de 2027 | (1) [Fortaleza, 31/12/2026](https://fortaleza1918.com.br/fortaleza-e-lucas-sasha-renovam-ate-o-fim-de-2027/) | Comunicado oficial anuncia extensão do contrato. |
| Fortaleza | Vinicius Silvestre | Goleiro | Renovação | Contrato renovado até 31/12/2028 | (1) [Fortaleza, 31/12/2026](https://fortaleza1918.com.br/fortaleza-e-vinicius-silvestre-renovam-contrato-ate-o-fim-de-2028/) | Comunicado do clube registra a renovação. |
| Fortaleza | Paulo Baya | Atacante | Saída / encerramento do vínculo | Fortaleza anunciou que não integra o planejamento para a temporada seguinte | (2) [ge, 02/12/2026](https://ge.globo.com/ce/futebol/times/fortaleza/noticia/2026/12/02/fortaleza-inicia-reformulacao-do-elenco-e-anuncia-saida-de-quatro-jogadores-veja-nomes.ghtml) | Anúncio de saída inclui o atleta entre quatro que não fazem parte dos planos. |
| Fortaleza | Rodriguinho | Meio-campista | Saída / encerramento do vínculo | Fortaleza anunciou saída; encerramento também consta de nota oficial do clube | (1) [Fortaleza, 02/12/2026](https://fortaleza1918.com.br/nota-de-agradecimento-rodriguinho/) | Nota oficial comunica fim do vínculo contratual. |
| Fortaleza | Welliton Matheus | Atacante | Saída / encerramento do vínculo | Fortaleza anunciou saída; não integra o planejamento de 2027 | (2) [ge, 02/12/2026](https://ge.globo.com/ce/futebol/times/fortaleza/noticia/2026/12/02/fortaleza-inicia-reformulacao-do-elenco-e-anuncia-saida-de-quatro-jogadores-veja-nomes.ghtml) | Reportagem identifica o atleta e confirma anúncio do clube. |
| Fortaleza | Chico da Costa | Centroavante | Saída / encerramento do vínculo | Fortaleza anunciou saída; não integra o planejamento de 2027 | (2) [ge, 02/12/2026](https://ge.globo.com/ce/futebol/times/fortaleza/noticia/2026/12/02/fortaleza-inicia-reformulacao-do-elenco-e-anuncia-saida-de-quatro-jogadores-veja-nomes.ghtml) | Reportagem identifica a saída comunicada pelo clube. |
| Fortaleza | Jaílson | Volante | Saída / encerramento do vínculo | Fortaleza comunicou encerramento do vínculo em 11/12 | (1) [Fortaleza, 11/12/2026](https://fortaleza1918.com.br/nota-de-agradecimento-jailson/) | Nota oficial agradece ao volante e comunica encerramento contratual. |
| Fortaleza | Bastos | Zagueiro | Saída / encerramento do vínculo | Fortaleza comunicou encerramento do vínculo em 16/12 | (1) [Fortaleza, 16/12/2026](https://fortaleza1918.com.br/nota-de-agradecimento-bastos/) | Nota oficial comunica fim da passagem do zagueiro. |
| Fortaleza | Vitinho | Atacante | Saída / encerramento do vínculo | Contrato encerrado; nota de agradecimento publicada pelo clube | (1) [Fortaleza, 31/12/2026](https://fortaleza1918.com.br/nota-de-agradecimento-vitinho/) | Clube comunica encerramento contratual. |
| Fortaleza | Mailton | Lateral-direito | Saída / fim de empréstimo | Vínculo com Fortaleza encerrado; Vila Nova oficializou sua contratação por empréstimo junto ao São Paulo | (2) [ge, 31/12/2026](https://ge.globo.com/go/futebol/times/vila-nova/noticia/2026/12/31/vila-nova-oficializa-a-contratacao-de-mailton-do-sao-paulo.ghtml); resumo no [ge Fortaleza, atualizado em 31/12/2026](https://ge.globo.com/ce/futebol/times/fortaleza/noticia/2026/12/04/contratacoes-do-fortaleza-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | O destino oficial informou que o atleta chega emprestado pelo São Paulo; o resumo de mercado do Fortaleza o lista entre os que saem. |
| Fortaleza | Tomás Cardona | — | Saída / fim de vínculo | Listado pelo ge entre as saídas para 2027 | (2) [ge Fortaleza, atualizado em 31/12/2026](https://ge.globo.com/ce/futebol/times/fortaleza/noticia/2026/12/04/contratacoes-do-fortaleza-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | O levantamento atualizado inclui Tomás Cardona nominalmente entre as saídas. |
| Fortaleza | Ryan | — | Saída / fim de vínculo | Listado pelo ge entre as saídas para 2027 | (2) [ge Fortaleza, atualizado em 31/12/2026](https://ge.globo.com/ce/futebol/times/fortaleza/noticia/2026/12/04/contratacoes-do-fortaleza-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | O levantamento atualizado inclui Ryan nominalmente entre as saídas. |
| Fortaleza | Ronald | — | Saída / fim de vínculo | Listado pelo ge entre as saídas para 2027 | (2) [ge Fortaleza, atualizado em 31/12/2026](https://ge.globo.com/ce/futebol/times/fortaleza/noticia/2026/12/04/contratacoes-do-fortaleza-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | O levantamento atualizado inclui Ronald nominalmente entre as saídas. |
| Fortaleza | Miritello | — | Saída / fim de vínculo | Listado pelo ge entre as saídas para 2027 | (2) [ge Fortaleza, atualizado em 31/12/2026](https://ge.globo.com/ce/futebol/times/fortaleza/noticia/2026/12/04/contratacoes-do-fortaleza-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | O levantamento atualizado inclui Miritello nominalmente entre as saídas. |
| Fortaleza | Magrão | — | Saída / desligamento | Listado pelo ge entre as saídas até o corte | (2) [ge Fortaleza, atualizado em 31/12/2026](https://ge.globo.com/ce/futebol/times/fortaleza/noticia/2026/12/04/contratacoes-do-fortaleza-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | O levantamento atualizado enumera o jogador entre as saídas. |

## Lacunas por clube

- **Flamengo:** os apontamentos prévios foram verificados, com ressalvas. Dyogo Alves: reportagem confiável informa não renovação e fim do vínculo em 31/12/2026; não localizei nota do Flamengo. Allan: retorno confirmado após o Corinthians não exercer a compra, mas futura permanência/aproveitamento não está definida. Viña: houve empréstimo ao River Plate, depois ao Cruzeiro; a reportagem de 17/12 informa retorno ao Flamengo após não haver acordo financeiro com o Cruzeiro, também sujeito a avaliação. Bruno Henrique e Danilo tiveram renovações anunciadas, mas isso não permite inferir status de contratos de outros atletas. Esta pesquisa não auditou individualmente toda venda/empréstimo de atletas de base e todas as operações do Flamengo na janela do meio do ano; movimentações adicionais devem ser conferidas antes de fechar uma base exaustiva.
- **Fluminense:** cobertura de fim de ano consultada informa Cano, Wesley Natã, Thiago Silva, Ganso, Santi Moreno e os retornos de Lavega, Lima e Lezcano. O levantamento do Lance consolidou as seis chegadas, doze saídas e cinco renovações da janela de início de 2026, mas não foi possível abrir e conferir uma fonte individual para cada operação mencionada ali; os registros correspondentes estão classificados (2) e citam esse balanço. Vendas/cessões encaminhadas sem confirmação de conclusão foram omitidas. Não foi localizado anúncio de contratação nova para 2027 nas fontes consultadas até 31/12.
- **Fortaleza:** anúncios oficiais confirmaram aquisições/contratações e saídas selecionadas; o ge atualizado em 31/12 fornece lista mais ampla de desligamentos e retornos. Para Cardona, Ryan, Ronald, Miritello e Magrão, a confirmação veio do levantamento jornalístico, não de nota oficial individual aberta. Também não se tratou a renovação do técnico Juan Pablo Vojvoda como movimento de atleta.

## Referências de contexto abertas

- [ge — Contratações do Flamengo para 2026: chegadas e saídas](https://ge.globo.com/futebol/times/flamengo/noticia/2025/12/08/contratacoes-do-flamengo-para-2026-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml), atualizado em 10/02/2026; aberto e consultado para Vitão, Andrew, Paquetá, Viña e saídas.
- [ge — Contratações do Flamengo para 2027](https://ge.globo.com/futebol/times/flamengo/noticia/2026/12/04/contratacoes-do-flamengo-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml), atualizado em 22/12/2026; aberto e consultado para delimitar rumores versus itens anunciados.
- [ge — Contratações do Fluminense para 2027](https://ge.globo.com/futebol/times/fluminense/noticia/2026/12/04/contratacoes-do-fluminense-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml), atualizado em 30/12/2026; aberto e consultado para entradas, renovações, saídas e retornos de fim de ano.
- [ge — Contratações do Fortaleza para 2027](https://ge.globo.com/ce/futebol/times/fortaleza/noticia/2026/12/04/contratacoes-do-fortaleza-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml), atualizado em 31/12/2026; aberto e consultado para chegadas, saídas, renovações e retornos.
- [O Dia — quem deixa o Fluminense no fim de 2026](https://odia.ig.com.br/esporte/fluminense/2026/12/7336156-com-ultimo-dia-de-2026-veja-quem-deixa-o-fluminense.html), 31/12/2026; aberto e consultado para a conclusão da venda de Riquelme e saídas por fim de contrato.
- [Lance — balanço da janela do Fluminense](https://www.lance.com.br/fluminense/fluminense-fecha-janela-de-transferencias-com-seis-reforcos-e-doze-saidas.html), 28/03/2026; aberto e consultado para a consolidação das operações no primeiro período de janela.

## Exclusões deliberadas / itens não confirmados

- Flamengo: não tratei a possível negociação de retorno de Allan/Viña como garantia de permanência em 2027; permanência depende de avaliação. Não incluí como fato as outras renovações citadas como prioridade/negociação aberta.
- Fluminense: não incluí sondagens, negociações abertas ou operações que apareceram somente como encaminhadas; a venda de Riquelme entrou apenas após reportagem conclusiva de 31/12.
- Fortaleza: não incluí as conversas/propostas de renovação que o executivo reportou como em andamento, exceto quando houve anúncio oficial. Também não incluí rumores de contratação.

**Grau de cobertura: parcial.** Há achados confirmados nos três clubes e boa cobertura dos movimentos de 2027 anunciados no fechamento do ano; ainda falta conciliar operação por operação das janelas anuais do Flamengo e do Fluminense com notas individuais oficiais, além de confirmar individualmente alguns fins de contrato do Fortaleza. Não há afirmação de que clubes sem linha adicional não tenham feito outros movimentos.



---

## Verificação complementar: Palmeiras, Red Bull Bragantino e Santos


**Corte:** 31/12/2026. **Escopo:** elencos masculinos dos clubes participantes da Série A 2027. Incluí renovações de atletas da base quando a reportagem os vincula explicitamente ao grupo profissional em 2027. Não presumi continuidade a partir de contrato anterior: cada linha abaixo tem confirmação expressa em fonte publicada até o corte.

A tabela registra 25 movimentações com confirmação em fonte oficial ou reportagem confiável. Para o Bragantino, as confirmações verificadas são saídas; não encontrei chegada masculina anunciada nas fontes consultadas. A operação Lucas Barbosa/Erick Belé não atingiu o critério de confirmação até 31/12 e ficou nas lacunas, não nos findings.

**Classificação da fonte:** tipo 1 = página oficial do clube de origem ou destino; tipo 2 = reportagem confiável que relata anúncio, registro ou conclusão. Posição aparece apenas quando informada pela fonte. “Retorno” contratual não significa confirmação de permanência no elenco.

| Clube | Jogador | Posição informada | Direção / tipo | Status exato até o corte | Fonte / tipo | URL direta | Publicação | Evidência curta |
|---|---|---|---|---|---|---|---|---|---|
| Palmeiras | Agustín Giay | Lateral-direito | Renovação | Contrato estendido até 2031 | ge, tipo 2 [1] | [Abrir reportagem](https://ge.globo.com/futebol/times/palmeiras/noticia/2026/11/16/palmeiras-renova-contratos-de-giay-e-mauricio-lucas-evangelista-deve-ser-o-proximo.ghtml) | 16/11/2026 | A matéria informa que os trâmites foram finalizados e o vínculo ampliado até 2031. |
| Palmeiras | Mauricio | Meia-atacante | Renovação | Contrato estendido até 2030 | ge, tipo 2 [1] | [Abrir reportagem](https://ge.globo.com/futebol/times/palmeiras/noticia/2026/11/16/palmeiras-renova-contratos-de-giay-e-mauricio-lucas-evangelista-deve-ser-o-proximo.ghtml) | 16/11/2026 | O ge relata acordo concluído e extensão de um ano, até 2030. |
| Palmeiras | Kauan Lima | Goleiro | Renovação | Renovou até 31/10/2029 | ge, tipo 2 [2] | [Abrir reportagem](https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/18/palmeiras-anuncia-renovacoes-de-contrato-de-kauan-lima-larson-e-heittor.ghtml) | 18/12/2026 | O clube oficializou a renovação; o ge diz que deve reforçar o grupo profissional no Paulista de 2027. |
| Palmeiras | Larson | Volante | Renovação | Renovou até o fim de 2031 | ge, tipo 2 [2] | [Abrir reportagem](https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/18/palmeiras-anuncia-renovacoes-de-contrato-de-kauan-lima-larson-e-heittor.ghtml) | 18/12/2026 | O clube oficializou a renovação; a matéria o inclui entre os jovens que devem reforçar o profissional no Paulista de 2027. |
| Palmeiras | Heittor | Atacante | Renovação | Renovou até o fim de 2031 | ge, tipo 2 [2] | [Abrir reportagem](https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/18/palmeiras-anuncia-renovacoes-de-contrato-de-kauan-lima-larson-e-heittor.ghtml) | 18/12/2026 | O clube oficializou a renovação; o ge o vincula ao grupo profissional no Paulista de 2027. |
| Palmeiras | Bruno Bertinato | Goleiro | Renovação | Vínculo renovado até junho de 2027 | ge, tipo 2 [3] | [Abrir reportagem](https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/28/palmeiras-renova-com-o-goleiro-bruno-bertinato-ate-o-meio-de-2027.ghtml) | 28/12/2026 | A matéria diz que o Palmeiras confirmou a renovação por mais seis meses, até junho de 2027. |
| Palmeiras | Micael | Zagueiro | Saída / venda definitiva ao Inter Miami | Venda assinada; jogador assinou contrato de cinco anos com o Inter Miami | ge, tipo 2 [4] | [Abrir reportagem](https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/11/palmeiras-acerta-a-venda-de-micael-para-o-inter-miami-dos-estados-unidos.ghtml) | 11/12/2026 | O ge relata assinatura da venda e do contrato com o clube da MLS. |
| Palmeiras | Bruno Rodrigues | Atacante | Saída / transferência definitiva para o Grêmio | Contratação fechada; contrato definitivo com o Grêmio até o fim de 2029 | Grêmio, tipo 1 [5] | [Abrir anúncio do destino](https://portal.gremio.net/noticias/bruno-rodrigues-chega-para-reforcar-o-gremio-20-12-2026) | 20/12/2026 | O anúncio do Grêmio confirma vínculo definitivo; o ge identificou o jogador como pertencente ao Palmeiras e vindo de empréstimo ao Cruzeiro. |
| Palmeiras | Raphael Veiga | Meia | Retorno de empréstimo / reintegração | Palmeiras definiu a volta e reintegração para 2027; empréstimo ao América-MEX termina em 31/12/2026 | ge, tipo 2 [6] | [Abrir reportagem](https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/14/palmeiras-acelera-planejamento-de-2027-depois-do-intercontinental-por-reforcos-e-mudancas-no-elenco.ghtml) | 14/12/2026 | O ge relata que diretoria e técnico já definiram seu retorno e que ele será reintegrado. |
| Red Bull Bragantino | Gabriel Girotto | Volante | Saída | Saída anunciada após duas temporadas; último jogo pelo clube em 02/12 | Red Bull Bragantino, tipo 1 [7] | [Abrir nota oficial](https://www.redbullbragantino.com/br-pt/noticias/nota-de-saida-gabriel-girotto) | 03/12/2026 | O clube anunciou a saída e publicou a despedida do jogador, que disse ser seu último dia no clube. |
| Red Bull Bragantino | Henry Mosquera | Atacante / extremo | Saída / transferência para o Vasco | Negócio selado; contratação pelo Vasco até o fim de 2030, sujeita a exames médicos previstos | ge, tipo 2 [8] | [Abrir reportagem do ge](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/16/vasco-acerta-contratacao-de-henry-mosquera.ghtml) | 16/12/2026 | O ge afirma que o negócio foi selado e informa prazo do contrato; exames ainda seriam realizados. |
| Red Bull Bragantino | Tiago Volpi | Goleiro | Saída | Clube anunciou que não seguirá; proposta do Oriente Médio aceita e renovação não assinada | Red Bull Bragantino, tipo 1 [9] | [Abrir nota oficial](https://www.redbullbragantino.com/br-pt/noticias/nota-oficial-saida-tiago-volpi) | 29/12/2026 | O clube comunicou a saída em comum acordo e explicou que o atleta optou pela proposta do exterior. |
| Santos | Everton Cebolinha | Atacante | Renovação | Renovou até o fim de 2029 | ge, tipo 2 [10] | [Abrir reportagem](https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/17/santos-renova-com-everton-cebolinha.ghtml) | 17/12/2026 | O Santos anunciou a renovação por três temporadas; a matéria reproduz a nota do clube. |
| Santos | Willian Arão | Zagueiro e volante | Renovação / prorrogação contratual | Prorrogação registrada; vínculo até o fim de 2027 | ge, tipo 2 [11] | [Abrir reportagem](https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/21/santos-registra-a-prorrogacao-de-contrato-de-willian-arao.ghtml) | 21/12/2026 | O ge informa o registro da prorrogação e a vigência até o fim de 2027. |
| Santos | Neymar | Atacante | Renovação | Novo contrato até 31/12/2027 | ge, tipo 2 [12] | [Abrir reportagem](https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/21/santos-anuncia-a-renovacao-de-contrato-de-neymar.ghtml) | 21/12/2026 | O ge relata o anúncio do Santos e reproduz a confirmação de que seguirá no clube até 31/12/2027. |
| Santos | Zé Ivaldo | Zagueiro | Retorno de empréstimo ao Santos | Listado pelo ge entre os que voltam de empréstimo; estava no Remo | ge, tipo 2 [13] | [Abrir balanço do ge](https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/04/contratacoes-do-santos-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | 04/12/2026, atualizado 21/12/2026 | O balanço do mercado inclui seu retorno; não confirma destino posterior ou permanência no elenco. |
| Santos | Luisão | Zagueiro | Retorno de empréstimo ao Santos | Listado pelo ge entre os que voltam de empréstimo; estava no Goiás | ge, tipo 2 [13] | [Abrir balanço do ge](https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/04/contratacoes-do-santos-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | 04/12/2026, atualizado 21/12/2026 | O balanço do mercado inclui seu retorno; não confirma destino posterior ou permanência no elenco. |
| Santos | Kevyson | Lateral-esquerdo | Retorno de empréstimo ao Santos | Listado pelo ge entre os que voltam de empréstimo; estava na Ponte Preta | ge, tipo 2 [13] | [Abrir balanço do ge](https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/04/contratacoes-do-santos-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | 04/12/2026, atualizado 21/12/2026 | O balanço do mercado inclui seu retorno; não confirma destino posterior ou permanência no elenco. |
| Santos | Hyan | Volante | Retorno de empréstimo ao Santos | Listado pelo ge entre os que voltam de empréstimo; estava no Avaí | ge, tipo 2 [13] | [Abrir balanço do ge](https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/04/contratacoes-do-santos-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | 04/12/2026, atualizado 21/12/2026 | O balanço do mercado inclui seu retorno; não confirma destino posterior ou permanência no elenco. |
| Santos | Enzo Monteiro | Atacante | Retorno de empréstimo ao Santos | Listado pelo ge entre os que voltam de empréstimo; estava no Chungbuk Cheongju | ge, tipo 2 [13] | [Abrir balanço do ge](https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/04/contratacoes-do-santos-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | 04/12/2026, atualizado 21/12/2026 | O balanço do mercado inclui seu retorno; não confirma destino posterior ou permanência no elenco. |
| Santos | Nathan | Lateral-direito | Saída ao fim do contrato | Contrato termina em dezembro de 2026; sem renovação anunciada, ficará livre em janeiro; estava emprestado ao Juventude | Lance!, tipo 2 [14] | [Abrir reportagem](https://www.lance.com.br/santos/veja-quem-esta-de-saida-do-santos-e-os-jogadores-em-fim-de-emprestimo-para-2027.html) | 15/12/2026 | Lance informa término contratual e decisão de não renovar o vínculo. |
| Santos | Patrick | Meio-campista | Saída ao fim do contrato | Contrato termina em dezembro de 2026; sem renovação anunciada, ficará livre em janeiro; estava emprestado ao Remo | Lance!, tipo 2 [14] | [Abrir reportagem](https://www.lance.com.br/santos/veja-quem-esta-de-saida-do-santos-e-os-jogadores-em-fim-de-emprestimo-para-2027.html) | 15/12/2026 | Lance informa término contratual e decisão de não renovar o vínculo. |
| Santos | Hayner | Lateral-direito | Saída ao fim do contrato | Contrato termina em dezembro de 2026; sem renovação anunciada, ficará livre em janeiro; estava emprestado ao Vila Nova | Lance!, tipo 2 [14] | [Abrir reportagem](https://www.lance.com.br/santos/veja-quem-esta-de-saida-do-santos-e-os-jogadores-em-fim-de-emprestimo-para-2027.html) | 15/12/2026 | Lance informa término contratual e decisão de não renovar o vínculo. |
| Santos | Gabriel Menino | Meio-campista | Fim de empréstimo / retorno ao Atlético-MG | Empréstimo ao Santos termina em dezembro de 2026 e não será renovado; reapresentação ao Atlético-MG prevista | Lance!, tipo 2 [14] | [Abrir reportagem](https://www.lance.com.br/santos/veja-quem-esta-de-saida-do-santos-e-os-jogadores-em-fim-de-emprestimo-para-2027.html) | 15/12/2026 | Lance confirma que o empréstimo não será estendido e prevê reapresentação ao clube de origem. |
| Santos | Lima | Meio-campista | Fim de empréstimo / retorno ao Fluminense | Empréstimo ao Santos termina em dezembro de 2026 e não será renovado; reapresentação ao Fluminense prevista para 02/01/2027 | Lance!, tipo 2 [14] | [Abrir reportagem](https://www.lance.com.br/santos/veja-quem-esta-de-saida-do-santos-e-os-jogadores-em-fim-de-emprestimo-para-2027.html) | 15/12/2026 | Lance confirma que não permanecerá e informa reapresentação prevista nas Laranjeiras em 2 de janeiro. |

## Lacunas por clube

### Palmeiras

O ge descrevia Lucas Barbosa como contratação encaminhada em 27/12, e em 31/12 ainda o chamava de reforço perto de ser anunciado. A reportagem de 26/12 dizia que Erick Belé acertara termos contratuais com o Bragantino, mas que exames médicos ainda eram etapa final. Não localizei anúncio oficial posterior nem reportagem que confirmasse a conclusão até o corte; por isso nenhum dos dois consta na tabela [15] [16].

O ge registrava que Marcelo Lomba ainda conversava sobre renovação. Também listava Rômulo, Gilberto, Caio Paulista e Luighi em empréstimos com fim em dezembro, sem conclusão confirmada sobre seus destinos para 2027. Não contei esses casos como renovações, permanências ou retornos definidos [17]. Nas fontes consultadas, não encontrei confirmação de outras saídas ou contratações concluídas além das linhas acima.

### Red Bull Bragantino

O balanço do ge atualizado em 16/12 dizia que ainda não havia contratação anunciada. Até o corte, não encontrei confirmação oficial de chegada masculina; a operação envolvendo Erick Belé e Lucas Barbosa permaneceu pendente nos relatos consultados [15] [18]. Também não incluí rumores ou negociações de outros atletas sem conclusão publicada.

### Santos

O ge listava Arthur, Philippe Coutinho e Gabigol como casos ainda sujeitos a negociação, e Andrey Quintino como contrato no fim sem renovação confirmada. Não os classifiquei como renovados nem como saídas concluídas [13]. Para os cinco retornos de empréstimo listados, as fontes confirmam a volta ao Santos, mas não a permanência no elenco nem o próximo destino. Não encontrei confirmação de nova contratação masculina para 2027 além desses retornos nas fontes consultadas.

## Referências

[1]: https://ge.globo.com/futebol/times/palmeiras/noticia/2026/11/16/palmeiras-renova-contratos-de-giay-e-mauricio-lucas-evangelista-deve-ser-o-proximo.ghtml "Palmeiras renova contratos de Giay e Mauricio; Lucas Evangelista deve ser o próximo — ge, 16/11/2026"
[2]: https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/18/palmeiras-anuncia-renovacoes-de-contrato-de-kauan-lima-larson-e-heittor.ghtml "Palmeiras anuncia renovações de contrato de Kauan Lima, Larson e Heittor — ge, 18/12/2026"
[3]: https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/28/palmeiras-renova-com-o-goleiro-bruno-bertinato-ate-o-meio-de-2027.ghtml "Palmeiras renova com Bruno Bertinato até junho de 2027 — ge, 28/12/2026"
[4]: https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/11/palmeiras-acerta-a-venda-de-micael-para-o-inter-miami-dos-estados-unidos.ghtml "Palmeiras acerta a venda de Micael para o Inter Miami — ge, 11/12/2026"
[5]: https://portal.gremio.net/noticias/bruno-rodrigues-chega-para-reforcar-o-gremio-20-12-2026 "Bruno Rodrigues chega para reforçar o Grêmio — Grêmio, 20/12/2026"
[6]: https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/14/palmeiras-acelera-planejamento-de-2027-depois-do-intercontinental-por-reforcos-e-mudancas-no-elenco.ghtml "Palmeiras acelera planejamento de 2027 — ge, 14/12/2026"
[7]: https://www.redbullbragantino.com/br-pt/noticias/nota-de-saida-gabriel-girotto "Nota de saída — Gabriel Girotto — Red Bull Bragantino, 03/12/2026"
[8]: https://ge.globo.com/futebol/times/vasco/noticia/2026/12/16/vasco-acerta-contratacao-de-henry-mosquera.ghtml "Vasco acerta a contratação do atacante Mosquera — ge, 16/12/2026"
[9]: https://www.redbullbragantino.com/br-pt/noticias/nota-oficial-saida-tiago-volpi "Nota oficial — Tiago Volpi — Red Bull Bragantino, 29/12/2026"
[10]: https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/17/santos-renova-com-everton-cebolinha.ghtml "Santos renova com Everton Cebolinha — ge, 17/12/2026"
[11]: https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/21/santos-registra-a-prorrogacao-de-contrato-de-willian-arao.ghtml "Santos registra a prorrogação de contrato de Willian Arão — ge, 21/12/2026"
[12]: https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/21/santos-anuncia-a-renovacao-de-contrato-de-neymar.ghtml "Santos anuncia a renovação de Neymar — ge, 21/12/2026"
[13]: https://ge.globo.com/sp/santos-e-regiao/futebol/times/santos/noticia/2026/12/04/contratacoes-do-santos-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml "Contratações do Santos para 2027 — ge, 04/12/2026, atualizado em 21/12/2026"
[14]: https://www.lance.com.br/santos/veja-quem-esta-de-saida-do-santos-e-os-jogadores-em-fim-de-emprestimo-para-2027.html "Veja quem está de saída do Santos e os jogadores em fim de empréstimo para 2027 — Lance!, 15/12/2026"
[15]: https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/26/bele-se-acerta-com-bragantino-e-negociacao-do-palmeiras-por-lucas-barbosa-fica-perto-de-anuncio.ghtml "Belé acerta com o Bragantino, e Palmeiras fica perto de anunciar Lucas Barbosa — ge, 26/12/2026"
[16]: https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/31/voce-sabia-lucas-barbosa-quase-jogou-no-palmeiras-dez-anos-atras-mas-foi-parar-em-rival.ghtml "Lucas Barbosa está perto de ser anunciado como reforço — ge, 31/12/2026"
[17]: https://ge.globo.com/futebol/times/palmeiras/noticia/2026/12/04/contratacoes-do-palmeiras-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml "Contratações do Palmeiras para 2027 — ge, 04/12/2026, atualizado em 21/12/2026"
[18]: https://ge.globo.com/sp/vale-do-paraiba-regiao/futebol/times/bragantino/noticia/2026/12/04/contratacoes-do-bragantino-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml "Contratações do Bragantino para 2027 — ge, 04/12/2026, atualizado em 16/12/2026"



---

## Verificação complementar: São Paulo e Vasco


**Corte:** 31/12/2026. **Escopo:** elenco masculino profissional dos clubes São Paulo e Vasco. A tabela abaixo registra movimentos com anúncio oficial ou confirmação jornalística de conclusão. Posição aparece apenas quando informada pela fonte. Não tratei contrato antigo como prova de permanência em 2027.

**Classificação das fontes:** (1) anúncio ou página oficial do clube/destino; (2) reportagem confiável que relata anúncio, assinatura ou conclusão; (3) não confirmado — excluído dos findings e apontado somente nas lacunas.

## Movimentos verificados

### São Paulo

| Clube | Jogador (posição, se informada) | Direção / tipo | Status exato até o corte | Fonte / tipo | Publicação | Evidência curta |
|---|---|---|---|---|---|---|
| São Paulo | Mailton (lateral-direito) | Renovação contratual | O clube ampliou o vínculo até 31/12/2028, antes válido até 31/12/2027. **É uma linha de renovação distinta do empréstimo a Vila Nova, já coberto na tabela parcial.** | (1) [São Paulo FC — comunicado oficial](https://www.saopaulofc.net/sao-paulo-empresta-mailton-para-o-vila-nova/) | 31/12/2026 | O texto oficial confirma que o contrato foi ampliado antes da conclusão do empréstimo. |
| São Paulo | Young | Saída / não renovação | Não teve o contrato renovado; saída ao fim do vínculo em 2026. | (2) [ge — balanço do elenco 2027](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/04/contratacoes-do-sao-paulo-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | 04/12/2026, atualizado em 24/12/2026 | O balanço atualizado lista o goleiro entre os atletas sem renovação. |
| São Paulo | Jandrei | Saída / não renovação | Não teve o contrato renovado; saída ao fim do vínculo em 2026. | (2) [ge — balanço do elenco 2027](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/04/contratacoes-do-sao-paulo-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | 04/12/2026, atualizado em 24/12/2026 | O balanço atualizado registra a não renovação. |
| São Paulo | Felipe Preis | Saída / não renovação | Não teve o contrato renovado; saída ao fim do vínculo em 2026. | (2) [ge — balanço do elenco 2027](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/04/contratacoes-do-sao-paulo-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | 04/12/2026, atualizado em 24/12/2026 | O balanço atualizado lista o atleta entre os contratos não renovados. |
| São Paulo | Rafael Tolói | Saída / não renovação | Não renovou e deixa o clube ao fim do contrato em 2026. | (2) [ge — balanço do elenco 2027](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/04/contratacoes-do-sao-paulo-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | 04/12/2026, atualizado em 24/12/2026 | O balanço lista o zagueiro entre as saídas por não renovação; ge voltou a confirmar a saída em 28/12. |
| São Paulo | Matheus Belém | Saída / não renovação | Não teve o contrato renovado; saída ao fim do vínculo em 2026. | (2) [ge — balanço do elenco 2027](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/04/contratacoes-do-sao-paulo-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | 04/12/2026, atualizado em 24/12/2026 | O balanço atualizado registra a não renovação. |
| São Paulo | Cauã Lucca (meia) | Saída / não renovação | O clube não renovará o contrato; saída ao fim do vínculo em 2026. | (2) [ge — balanço do elenco 2027](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/04/contratacoes-do-sao-paulo-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | 04/12/2026, atualizado em 24/12/2026 | A atualização informa que o meia não terá o contrato renovado. |
| São Paulo | Cauly (meio-campista) | Retorno de empréstimo ao Bahia | O empréstimo não foi renovado; o balanço atualizado informa retorno ao Bahia. | (2) [ge — balanço do elenco 2027](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/04/contratacoes-do-sao-paulo-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml) | 04/12/2026, atualizado em 24/12/2026 | A matéria registra que não houve renovação do empréstimo e que ele retorna ao Bahia. |
| São Paulo | Patryck Lanza (lateral-esquerdo) | Retorno de empréstimo do Juventude | O ge informa que retorna do empréstimo e deve se reapresentar ao São Paulo; o destino contratual posterior ainda seria definido. | (2) [ge — situação do elenco para a reapresentação](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/28/como-esta-o-elenco-do-sao-paulo-veja-quem-deve-se-reapresentar-no-dia-2-de-janeiro.ghtml) | 28/12/2026 | O artigo identifica o retorno do empréstimo e o inclui entre os esperados na reapresentação. |

### Vasco

| Clube | Jogador (posição, se informada) | Direção / tipo | Status exato até o corte | Fonte / tipo | Publicação | Evidência curta |
|---|---|---|---|---|---|---|
| Vasco | Robert Renan (zagueiro) | Entrada / compra definitiva | Vasco exerceu a opção de compra; transferência definitiva a partir de janeiro de 2027 e contrato de longa duração assinado. | (2) [ge — compra de Robert Renan](https://ge.globo.com/futebol/times/vasco/noticia/2026/11/18/vasco-compra-robert-renan-e-traca-plano-para-zagueiro-chegar-a-selecao.ghtml) | 18/11/2026 | O ge informa o exercício da opção e a assinatura de novo vínculo. |
| Vasco | Cuiabano (lateral-esquerdo) | Entrada / compra definitiva | Incluído pelo ge entre as cinco contratações definitivas do Vasco para 2027. | (2) [ge — cinco reforços para 2027](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/19/com-cinco-reforcos-para-2027-vasco-tenta-promover-saidas-para-virar-o-ano-com-elenco-menos-inchado.ghtml) | 19/12/2026 | A reportagem lista Cuiabano como um dos cinco reforços já contratados definitivamente. |
| Vasco | Carlos Vinícius (centroavante) | Entrada / pré-contrato | Pré-contrato assinado; será reforço em 2027 após encerrar o vínculo com o Grêmio. | (2) [ge — pré-contrato de Carlos Vinícius](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/03/de-saida-do-gremio-carlos-vinicius-e-aguardado-no-vasco-apos-final-da-copa-do-brasil.ghtml) | 03/12/2026 | O ge afirma expressamente que o pré-contrato está assinado e informa a confirmação do técnico do Grêmio. |
| Vasco | Lucas Rodrigues (volante) | Entrada / contratação definitiva | Incluído pelo ge entre as cinco contratações definitivas do Vasco para 2027. | (2) [ge — cinco reforços para 2027](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/19/com-cinco-reforcos-para-2027-vasco-tenta-promover-saidas-para-virar-o-ano-com-elenco-menos-inchado.ghtml) | 19/12/2026 | A reportagem identifica Lucas Rodrigues na lista das cinco contratações definitivas já feitas. |
| Vasco | Henry Mosquera (atacante) | Entrada / contratação definitiva | Negócio selado com o Bragantino; incluído pelo ge entre as cinco contratações definitivas para 2027. | (2) [ge — acerto por Mosquera](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/16/vasco-acerta-contratacao-de-henry-mosquera.ghtml) e [ge — cinco reforços para 2027](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/19/com-cinco-reforcos-para-2027-vasco-tenta-promover-saidas-para-virar-o-ano-com-elenco-menos-inchado.ghtml) | 16/12/2026; confirmação de elenco em 19/12/2026 | O ge relata que o negócio foi selado e depois inclui Mosquera entre as cinco contratações definitivas. |
| Vasco | Mateus Carvalho (volante) | Renovação | Contrato renovado até dezembro de 2029. | (2) [ge — renovação de quatro jogadores](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/11/vasco-anuncia-renovacao-de-contrato-de-quatro-jogadores-veja-a-lista.ghtml) | 11/12/2026 | A reportagem informa o anúncio da renovação e a duração do novo vínculo. |
| Vasco | Phillipe Gabriel (goleiro) | Renovação | Contrato renovado até o fim de 2029. | (2) [ge — renovação de quatro jogadores](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/11/vasco-anuncia-renovacao-de-contrato-de-quatro-jogadores-veja-a-lista.ghtml) | 11/12/2026 | A matéria relata a renovação do goleiro formado na base. |
| Vasco | Euder | Renovação | Novo contrato até dezembro de 2028. | (2) [ge — renovação de quatro jogadores](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/11/vasco-anuncia-renovacao-de-contrato-de-quatro-jogadores-veja-a-lista.ghtml) | 11/12/2026 | O ge informa a renovação e o prazo do vínculo. |
| Vasco | Avellar | Renovação | Novo contrato até o fim de 2030. | (2) [ge — renovação de quatro jogadores](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/11/vasco-anuncia-renovacao-de-contrato-de-quatro-jogadores-veja-a-lista.ghtml) | 11/12/2026 | A matéria relata a ampliação do contrato do atleta da base. |
| Vasco | Pablo (goleiro) | Renovação | Novo vínculo assinado até o fim de 2028; o contrato anterior terminava em dezembro de 2026. | (2) [ge — renovação de Pablo](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/17/vasco-renova-o-contrato-do-goleiro-pablo-ate-o-fim-de-2028.ghtml) | 17/12/2026 | O ge confirma que o goleiro já assinou o novo vínculo. |
| Vasco | Carlos Cuesta (zagueiro) | Saída / fim de empréstimo | Vasco não exerceu a opção de compra e liberou o jogador; retorna ao Galatasaray ao término do empréstimo. | (2) [ge — saída de Cuesta](https://ge.globo.com/futebol/times/vasco/noticia/2026/11/24/vasco-oficializa-saida-de-cuesta.ghtml) | 24/11/2026 | O clube informou a liberação do zagueiro e não ficou com o atleta em definitivo. |
| Vasco | Johan Rojas (meia) | Saída / fim de empréstimo | Vasco não exerceu a opção de compra; empréstimo termina ao fim da temporada e o jogador não volta a atuar pelo clube. | (2) [ge — retorno de Rojas à Colômbia](https://ge.globo.com/futebol/times/vasco/noticia/2026/11/23/rojas-volta-para-a-colombia-e-nao-joga-mais-pelo-vasco.ghtml) | 23/11/2026 | O ge informa que o Vasco o liberou dos últimos jogos e não exercerá a opção de compra. |
| Vasco | Tchê Tchê (volante) | Saída / não renovação | Contrato até dezembro de 2026; Vasco decidiu não renovar para 2027. | (2) [ge — decisões sobre Jair e Tchê Tchê](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/01/vasco-nao-subira-proposta-por-jair-e-tche-tche-esta-fora-dos-planos-para-2027.ghtml) | 01/12/2026 | A reportagem afirma que ele não permanecerá na temporada de 2027. |
| Vasco | Jair (volante) | Saída / fim de contrato e transferência | Recusou a proposta de renovação do Vasco; assinou contrato de duas temporadas com o Botafogo, como agente livre a partir de 01/01/2027. | (2) [ge — Botafogo fecha com Jair](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/26/botafogo-fecha-a-contratacao-de-jair-do-vasco.ghtml) | 26/12/2026 | O ge confirma assinatura do contrato e fim do vínculo com o Vasco em 31/12. |
| Vasco | Daniel Fuzato (goleiro) | Saída / fim de contrato | Não foi procurado para renovar; assinou com a Portuguesa até o fim de 2027. | (2) [ge — Fuzato acerta com a Portuguesa](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/21/apos-nao-renovar-com-o-vasco-daniel-fuzato-acerta-com-a-portuguesa.ghtml) | 21/12/2026 | A reportagem confirma o novo contrato e a saída do Vasco. |
| Vasco | Riquelme (lateral) | Saída / fim de contrato | Encerrou o vínculo com o Vasco em dezembro e assinou em definitivo com o CRB até o fim de 2027. | (2) [ge — Riquelme no CRB](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/23/cria-do-vasco-riquelme-mira-retomada-na-carreira-no-crb-para-voltar-a-jogar-depois-de-dois-anos.ghtml) | 23/12/2026 | O ge registra o fim do vínculo com o Vasco e a assinatura pelo CRB. |
| Vasco | Walace Falcão (zagueiro) | Saída / empréstimo ao Bangu | Empréstimo oficializado até setembro de 2027, sem opção de compra. | (2) [ge — empréstimo de Walace Falcão](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/01/vasco-oficializa-emprestimo-de-walace-falcao-ao-bangu.ghtml) | 01/12/2026 | A notícia registra a oficialização pelo Vasco e o prazo de cessão. |
| Vasco | Ray Breno (meia) | Saída / transferência definitiva | Acertou transferência definitiva ao Atlético-GO para 2027 após empréstimo ao Juventude. | (2) [ge — Atlético-GO acerta com Ray Breno](https://ge.globo.com/go/futebol/times/atletico-go/noticia/2026/12/22/atletico-go-acerta-contratacao-de-volante-bruno-matias-e-meia-ray-breno.ghtml) | 22/12/2026 | O ge informa que os jogadores chegam em definitivo ao Atlético-GO. |
| Vasco | Nuno Moreira (atacante) | Saída / venda | Venda ao Santos Laguna acordada por todas as partes; a reportagem registra que ainda faltavam assinaturas e trâmites burocráticos. | (2) [ge — venda de Nuno Moreira](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/26/vasco-fecha-venda-de-nuno-moreira-para-clube-mexicano.ghtml) | 26/12/2026 | O ge diz que o jogador não é mais atleta do Vasco e que o acordo estava fechado, embora a burocracia final pendesse. |
| Vasco | Claudio Spinelli (atacante) | Saída / empréstimo ao Mirassol | Empréstimo oficializado até dezembro de 2027; o atacante se apresentou, passou nos exames e treinava com o Mirassol. | (2) [ge — anúncio do empréstimo de Spinelli](https://ge.globo.com/sp/tem-esporte/futebol/noticia/2026/12/31/vasco-anuncia-emprestimo-de-spinelli-ao-mirassol.ghtml) | 31/12/2026 | O ge informa que o Vasco oficializou o empréstimo por meio de seu site. |
| Vasco | Sforza | Retorno de empréstimo | O ge lista o retorno do empréstimo ao Talleres entre os jogadores que voltariam para 2027; utilização futura não definida. | (2) [ge — cinco reforços e retornos ao elenco](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/19/com-cinco-reforcos-para-2027-vasco-tenta-promover-saidas-para-virar-o-ano-com-elenco-menos-inchado.ghtml) | 19/12/2026 | A matéria identifica expressamente Sforza entre os jogadores que voltariam de empréstimo. |
| Vasco | Garré | Retorno de empréstimo | O ge o inclui entre atletas que retornariam de empréstimo e não estavam nos planos para a próxima temporada. | (2) [ge — saída de dez atletas e reformulação](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/27/vasco-encaminha-a-saida-de-dez-atletas-e-segue-reformulacao-para-enxugar-elenco.ghtml) | 27/12/2026 | A reportagem cita Garré entre os atletas que retornam de empréstimo. |

## Lacunas e operações excluídas

### São Paulo

- **Kanu:** não incluído nos movimentos confirmados. Em 30/12 o ge informou que passou nos exames, mas ainda “vai assinar” e que o clube só oficializaria as contratações depois de 01/01. O status consultado até o corte é de assinatura/anúncio futuro, não de transação concluída. [ge, 30/12/2026](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/30/kanu-e-aprovado-em-exames-medicos-no-sao-paulo-e-vai-assinar-contrato-de-dois-anos.ghtml)
- **Patrick:** não incluído. Em 21/12, o ge disse que faltava o aval da Portuguesa e a negociação ainda precisava ser sacramentada; em 28/12, o ge ainda dizia que as contratações precisavam ser oficializadas. [ge, 21/12/2026](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/21/sao-paulo-se-acerta-com-o-novorizontino-por-patrick-e-aguarda-aval-da-portuguesa.ghtml) · [ge, 28/12/2026](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/28/como-esta-o-elenco-do-sao-paulo-veja-quem-deve-se-reapresentar-no-dia-2-de-janeiro.ghtml)
- **Adson:** empréstimo do Vasco ao São Paulo ainda era descrito como “por detalhes de finalizar” em 27/12. Não localizei confirmação de conclusão até o corte. [ge, 27/12/2026](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/27/sao-paulo-avanca-pela-contratacao-de-adson-do-vasco.ghtml)
- **Lucas Moura:** conversas para renovar foram abertas, mas a definição ficou para janeiro; não registrar renovação em 2027 com base no vínculo anterior. [ge, 26/12/2026](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/26/sao-paulo-inicia-conversas-com-lucas-por-renovacao-mas-definicao-fica-para-janeiro.ghtml)
- A busca não encontrou confirmação de outra chegada do elenco profissional do São Paulo até 31/12 além das operações acima; Patrick e Kanu permanecem na lacuna, não nos findings.
- **Mailton ao Vila Nova:** confirmado pelo São Paulo em 31/12, mas a operação de empréstimo já consta da tabela parcial. Não a repliquei como novo movimento. A nota oficial também confirma a extensão de contrato, registrada acima como linha distinta.

### Vasco

- **Adson ao São Paulo:** ge ainda descrevia o empréstimo como pendente de finalização em 27/12; não o incluí. [ge, 27/12/2026](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/27/sao-paulo-avanca-pela-contratacao-de-adson-do-vasco.ghtml)
- **Lyncon ao Internacional:** reportagem de 25/12 falava em empréstimo encaminhado, exames e assinatura futuros; não localizei conclusão oficial ou jornalística posterior até o corte. [ge, 25/12/2026](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/25/vasco-encaminha-emprestimo-de-lyncon-ao-internacional.ghtml)
- **Puma Rodríguez:** a renovação aparecia como pauta em negociação, sem confirmação final localizada até 31/12. A busca também não encontrou outras renovações concluídas além das listadas.

## Referências de contexto

- [ge — panorama de chegadas, permanências e saídas do São Paulo, atualizado em 24/12](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/04/contratacoes-do-sao-paulo-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml)
- [ge — elenco do São Paulo para reapresentação em 02/01](https://ge.globo.com/futebol/times/sao-paulo/noticia/2026/12/28/como-esta-o-elenco-do-sao-paulo-veja-quem-deve-se-reapresentar-no-dia-2-de-janeiro.ghtml)
- [ge — chegadas e saídas do Vasco para 2027, atualizado em 29/12](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/04/contratacoes-do-vasco-para-2027-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml)
- [ge — saídas encaminhadas do Vasco, 27/12](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/27/vasco-encaminha-a-saida-de-dez-atletas-e-segue-reformulacao-para-enxugar-elenco.ghtml)
- [ge — renovação de quatro jogadores do Vasco, 11/12](https://ge.globo.com/futebol/times/vasco/noticia/2026/12/11/vasco-anuncia-renovacao-de-contrato-de-quatro-jogadores-veja-a-lista.ghtml)


---

# Anexo B — Conferência de clubes e elencos enviada pelo usuário

# Prancheta: conferência dos clubes para 2027

Consulta em 31/12/2026. “Sem pesquisa” não quer dizer que o jogador continua no clube. Os jogadores gerados pelo jogo para completar os 23 do elenco ficaram de fora.

## Saídas que atingem jogadores do jogo

| Clube | Jogador | Situação | Fonte |
|---|---|---|---|
| Corinthians | André Carrillo | Saída | [URL](https://br.bolavip.com/corinthians/corinthians-perde-nove-jogadores-2027-saidas), 31/12 |
| Corinthians | Yuri Alberto | Saída noticiada (conferir) | [URL](https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-paulista/corinthians/mercado-da-bola-do-corinthians-para-2027-veja-reforcos-saidas-e-negociacoes-do-clube/), ~22/12 |
| Fluminense | Paulo Henrique Ganso | Saída | [URL](https://www.netflu.com.br/resumo-do-dia-novo-patrocinador-futuro-de-lavega-e-movimentacoes-no-mercado-da-bola-do-fluminense-28-12/), 28/12 |
| Bahia | Éverton Ribeiro | Saída | [URL](https://www.bahianoticias.com.br/esportes/bahia/34382-vai-e-vem-do-bahia-veja-quem-chega-quem-sai-e-quem-negocia-com-o-esquadrao-para-2027), 15/12 |

## Clubes brasileiros na divisão errada para 2027

| Clube | No jogo | Em 2027 |
|---|---|---|
| Botafogo FR | A | B |
| SC Internacional | A | B |
| Sport Club do Recife | A | B |
| Ceará SC | A | B |
| Club Athletico Paranaense | B | A |
| Coritiba FBC | B | A |
| América Futebol Clube | B | C |
| Avaí FC | B | C |
| Paysandu SC | B | C |
| Vila Nova FC | B | A |
| Clube Náutico Capibaribe | C | B |
| Centro Sportivo Alagoano | C | D |
| São Bernardo FC | C | B |
| AD Confiança | C | D |
| Tombense FC | C | D |
| Santa Cruz FC | D | B |
| Paraná Clube | D | não está nas listas A–D |
| AA Internacional de Limeira | D | B |

Clubes da Série A 2027 que não existem no jogo: Novorizontino.

## No jogo: A

### CR Flamengo
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Agustín Rossi | Vínculo até 2027 ([fonte](https://sopacultural.com/flamengo-renovacoes-pedro-leo-pereira-2027/), 26/12) |
| Léo Ortiz | Não apareceu na pesquisa |
| Léo Pereira | Vínculo até 12/2027 ([fonte](https://sopacultural.com/flamengo-renovacoes-pedro-leo-pereira-2027/), 26/12) |
| Wesley França | Não apareceu na pesquisa |
| Alex Sandro | Renovado até 12/2027 ([fonte](https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-carioca/flamengo/mercado-da-bola-do-flamengo-para-2027-veja-reforcos-saidas-e-negociacoes-do-clube/), ~24/12) |
| Erick Pulgar | Renovado até 2029 ([fonte](https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-carioca/flamengo/mercado-da-bola-do-flamengo-para-2027-veja-reforcos-saidas-e-negociacoes-do-clube/), ~24/12) |
| Gerson Santos | Não apareceu na pesquisa |
| Giorgian De Arrascaeta | Não apareceu na pesquisa |
| Nicolás de la Cruz | Não apareceu na pesquisa |
| Luiz Araújo | Vínculo até 2027 (Grêmio negocia) ([fonte](https://sopacultural.com/flamengo-renovacoes-pedro-leo-pereira-2027/), 26/12) |
| Bruno Henrique | Renovado até 12/2027 ([fonte](https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-carioca/flamengo/mercado-da-bola-do-flamengo-para-2027-veja-reforcos-saidas-e-negociacoes-do-clube/), ~24/12) |
| Pedro Guilherme | Vínculo até 12/2027 ([fonte](https://sopacultural.com/flamengo-renovacoes-pedro-leo-pereira-2027/), 26/12) |

### SE Palmeiras
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Weverton Pereira | Sem pesquisa |
| Gustavo Gómez | Sem pesquisa |
| Murilo Cerqueira | Sem pesquisa |
| Joaquín Piquerez | Sem pesquisa |
| Marcos Rocha | Sem pesquisa |
| Aníbal Moreno | Sem pesquisa |
| Richard Ríos | Sem pesquisa |
| Raphael Veiga | Sem pesquisa |
| Maurício Magalhães | Sem pesquisa |
| Estêvão Willian | Sem pesquisa |
| Paulinho Henrique | Sem pesquisa |
| Vitor Roque | Sem pesquisa |

### Botafogo FR
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| John Victor | Sem pesquisa |
| Bastos Quissanga | Sem pesquisa |
| Alexander Barboza | Sem pesquisa |
| Alex Telles | Sem pesquisa |
| Vitinho Leite | Sem pesquisa |
| Gregore Magalhães | Sem pesquisa |
| Marlon Freitas | Sem pesquisa |
| Jefferson Savarino | Sem pesquisa |
| Matheus Martins | Sem pesquisa |
| Artur Guimarães | Sem pesquisa |
| Igor Jesus | Sem pesquisa |

### Clube Atlético Mineiro
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Everson Felipe | Não apareceu na pesquisa |
| Junior Alonso | Não apareceu na pesquisa |
| Lyanco Vojnovic | Não apareceu na pesquisa |
| Guilherme Arana | Não apareceu na pesquisa |
| Alan Franco | Não apareceu na pesquisa |
| Gustavo Scarpa | Não apareceu na pesquisa |
| Tomás Cuello | Renovado até 2029 ([fonte](https://www.terra.com.br/esportes/atletico-mg/vitinho-ze-vitor-melk-tomas-cuello-gabriel-delfim-e-thiago-borbas-o-mercado-da-bola-do-atletico-mg-para-2027,d66c858345ab004a0863deade5a459c0g0s37bbx.html), ~17/12) |
| Hulk Paraíba | Não apareceu na pesquisa |

### São Paulo FC
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Rafael Pires | Sem pesquisa |
| Robert Arboleda | Sem pesquisa |
| Alan Franco SP | Sem pesquisa |
| Pablo Maia | Sem pesquisa |
| Alisson Castro | Sem pesquisa |
| Oscar Emboaba | Sem pesquisa |
| Lucas Moura | Sem pesquisa |
| Luciano Neves | Sem pesquisa |
| Jonathan Calleri | Sem pesquisa |

### SC Internacional
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Sergio Rochet | Sem pesquisa |
| Vitão Eduardo | Sem pesquisa |
| Alexandro Bernabei | Sem pesquisa |
| Fernando Reges | Sem pesquisa |
| Alan Patrick | Sem pesquisa |
| Wesley Ribeiro | Sem pesquisa |
| Rafael Borré | Sem pesquisa |
| Enner Valencia | Sem pesquisa |

### SC Corinthians Paulista
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Hugo Souza | Não apareceu na pesquisa |
| Félix Torres | Retorno de empréstimo ([fonte](https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-paulista/corinthians/mercado-da-bola-do-corinthians-para-2027-veja-reforcos-saidas-e-negociacoes-do-clube/), ~22/12) |
| André Ramalho | Não verificado (renovação em aberto) ([fonte](https://www.universotimao.com/noticias/corinthians-anuncia-sete-saidas-e-reformulacao-do-elenco-para-2027-com-nova-gestao-beadd464/), ~09/12) |
| José Martínez | Não apareceu na pesquisa |
| Rodrigo Garro | Não apareceu na pesquisa |
| André Carrillo | Saída ([fonte](https://br.bolavip.com/corinthians/corinthians-perde-nove-jogadores-2027-saidas), 31/12) |
| Memphis Depay | Não apareceu na pesquisa |
| Yuri Alberto | Saída noticiada (conferir) ([fonte](https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-paulista/corinthians/mercado-da-bola-do-corinthians-para-2027-veja-reforcos-saidas-e-negociacoes-do-clube/), ~22/12) |

### Cruzeiro EC
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Cássio Ramos | Não apareceu na pesquisa |
| Fabrício Bruno | Não apareceu na pesquisa |
| William Furtado | Renovado até 12/2027 ([fonte](https://www.terra.com.br/esportes/cruzeiro/o-mercado-do-cruzeiro-ate-aqui-tres-saidas-duas-renovacoes-e-busca-por-defensores,8ebc34563eed10892bd4c10bd0e9a4b5msbn7gmm.html), 31/12) |
| Lucas Romero | Não apareceu na pesquisa |
| Matheus Henrique | Não apareceu na pesquisa |
| Matheus Pereira | Não apareceu na pesquisa |
| Gabriel Barbosa | Não apareceu na pesquisa |
| Kaio Jorge | Não apareceu na pesquisa |

### Fluminense FC
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Fábio Lopes | Não apareceu na pesquisa |
| Thiago Silva | Renovado até 12/2027 ([fonte](https://canalflunews.com.br/2026/12/26/como-o-fluminense-esta-se-arrumando-para-2027-confira-o-mercado-tricolor-coluna-rodrigo-amaral/), 26/12) |
| Facundo Bernal | Não apareceu na pesquisa |
| Paulo Henrique Ganso | Saída ([fonte](https://www.netflu.com.br/resumo-do-dia-novo-patrocinador-futuro-de-lavega-e-movimentacoes-no-mercado-da-bola-do-fluminense-28-12/), 28/12) |
| Jhon Arias | Não apareceu na pesquisa |
| Germán Cano | Renovado até 06/2027 ([fonte](https://canalflunews.com.br/2026/12/26/como-o-fluminense-esta-se-arrumando-para-2027-confira-o-mercado-tricolor-coluna-rodrigo-amaral/), 26/12) |

### Grêmio FBPA
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Tiago Volpi | Não apareceu na pesquisa |
| Walter Kannemann | Contrato até 12/2027 ([fonte](https://www.terra.com.br/esportes/gremio/fabian-balbuena-tiago-augusto-gustavo-martins-riquelme-jovane-cabral-joao-pedro-martin-braithwaite-walter-kannemann-e-thiago-beltrame-os-9-jogadores-do-gremio-com-contrato-ate-2027,475c2310d6168ba612af82869f7c0f931kekou7n.html), ~11/12) |
| Mathías Villasanti | Não apareceu na pesquisa |
| Franco Cristaldo | Não apareceu na pesquisa |
| Martin Braithwaite | Contrato até 12/2027 ([fonte](https://www.terra.com.br/esportes/gremio/fabian-balbuena-tiago-augusto-gustavo-martins-riquelme-jovane-cabral-joao-pedro-martin-braithwaite-walter-kannemann-e-thiago-beltrame-os-9-jogadores-do-gremio-com-contrato-ate-2027,475c2310d6168ba612af82869f7c0f931kekou7n.html), ~11/12) |

### EC Bahia
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Marcos Felipe | Não apareceu na pesquisa |
| Gabriel Xavier | Não apareceu na pesquisa |
| Caio Alexandre | Não apareceu na pesquisa |
| Jean Lucas | Não apareceu na pesquisa |
| Éverton Ribeiro | Saída ([fonte](https://www.bahianoticias.com.br/esportes/bahia/34382-vai-e-vem-do-bahia-veja-quem-chega-quem-sai-e-quem-negocia-com-o-esquadrao-para-2027), 15/12) |
| Cauly Oliveira | Não apareceu na pesquisa |
| Erick Pulga | Não apareceu na pesquisa |

### Fortaleza EC
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| João Ricardo | Não apareceu na pesquisa |
| Emanuel Brítez | Não apareceu na pesquisa |
| Tomás Pochettino | Retorno de empréstimo ([fonte](https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-do-nordeste/fortaleza/mercado-da-bola-do-fortaleza-para-2027-veja-reforcos-saidas-e-negociacoes-do-clube/), ~10/12) |
| Yago Pikachu | Não apareceu na pesquisa |
| Moisés Vieira | Não apareceu na pesquisa |
| Juan Martín Lucero | Não apareceu na pesquisa |

### Santos FC
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Gabriel Brazão | Sem pesquisa |
| Gil Baldo | Sem pesquisa |
| João Schmidt | Sem pesquisa |
| Neymar Jr | Sem pesquisa |
| Guilherme Augusto | Sem pesquisa |
| Tiquinho Soares | Sem pesquisa |

### CR Vasco da Gama
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Léo Jardim | Sem pesquisa |
| Lucas Piton | Sem pesquisa |
| Philippe Coutinho | Sem pesquisa |
| Dimitri Payet | Sem pesquisa |
| Pablo Vegetti | Sem pesquisa |

### Red Bull Bragantino
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Cleiton Schwengber | Sem pesquisa |
| Juninho Capixaba | Sem pesquisa |
| Lucas Evangelista | Sem pesquisa |
| Eduardo Sasha | Sem pesquisa |

### EC Vitória
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Lucas Arcanjo | Sem pesquisa |
| Wagner Leonardo | Sem pesquisa |
| Matheuzinho Farias | Sem pesquisa |
| Alerrandro Souza | Sem pesquisa |

### EC Juventude
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Nenê Carvalho | Sem pesquisa |
| Jadson Alves | Sem pesquisa |
| Gilberto Oliveira | Sem pesquisa |

### Sport Club do Recife
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Caíque França | Sem pesquisa |
| Lucas Lima | Sem pesquisa |
| Gustavo Coutinho | Sem pesquisa |

### Ceará SC
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Bruno Ferreira | Sem pesquisa |
| Lucas Mugni | Sem pesquisa |
| Pedro Raul | Sem pesquisa |

### Mirassol FC
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Alex Muralha | Sem pesquisa |
| Reinaldo Manoel | Sem pesquisa |
| Chico Kim | Sem pesquisa |

## No jogo: B

### Club Athletico Paranaense
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Mycael Pontes | Não apareceu na pesquisa |
| Lucas Esquivel | Não apareceu na pesquisa |
| Bruno Zapelli | Não apareceu na pesquisa |
| Pablo Felipe | Não apareceu na pesquisa |

### Coritiba FBC
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Pedro Morisco | Não apareceu na pesquisa |
| Sebastián Gómez | Não apareceu na pesquisa |
| Josué Pesqueira | Não verificado (em negociação) ([fonte](https://folhadecuritiba.com.br/saida-jogadores-coritiba-2027), 12/12) |

### Goiás EC
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Tadeu Ferreira | Sem pesquisa |
| Marcão Silva | Sem pesquisa |

### Atlético Clube Goianiense
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Ronaldo Strada | Sem pesquisa |
| Shaylon Kallyson | Sem pesquisa |

### Criciúma EC
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Gustavo Silva | Sem pesquisa |
| Fellipe Mateus | Sem pesquisa |

### América Futebol Clube
Divisão em 2027: C

| Jogador no jogo | Conferência |
|---|---|
| Juninho Valoura | Sem pesquisa |

### Cuiabá EC
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Walter Leandro | Sem pesquisa |

### Avaí FC
Divisão em 2027: C

| Jogador no jogo | Conferência |
|---|---|
| Giovanni Augusto | Sem pesquisa |

### Paysandu SC
Divisão em 2027: C

| Jogador no jogo | Conferência |
|---|---|
| Nicolas Godinho | Sem pesquisa |

### Clube do Remo
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Pedro Vitor | Sem pesquisa |

### Vila Nova FC
Divisão em 2027: A

| Jogador no jogo | Conferência |
|---|---|
| Alesson dos Santos | Sem pesquisa |

### Associação Chapecoense
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Giovanni Pavani | Sem pesquisa |

## No jogo: C

### Clube Náutico Capibaribe
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Paulo Sérgio | Sem pesquisa |
| Patrick Allan | Sem pesquisa |

### AA Ponte Preta
Divisão em 2027: C

| Jogador no jogo | Conferência |
|---|---|
| Elvis Vieira | Sem pesquisa |
| Jeh Silva | Sem pesquisa |

### Guarani FC
Divisão em 2027: C

| Jogador no jogo | Conferência |
|---|---|
| Matheus Bueno | Sem pesquisa |
| João Victor | Sem pesquisa |

### Figueirense FC
Divisão em 2027: C

| Jogador no jogo | Conferência |
|---|---|
| Camilo Farias | Sem pesquisa |
| Marlyson Conceição | Sem pesquisa |

### ABC FC
Divisão em 2027: C

| Jogador no jogo | Conferência |
|---|---|
| Wallyson Ricardo | Sem pesquisa |

### Centro Sportivo Alagoano
Divisão em 2027: D

| Jogador no jogo | Conferência |
|---|---|
| Tiago Marques | Sem pesquisa |

### Botafogo FC-PB
Divisão em 2027: C

| Jogador no jogo | Conferência |
|---|---|
| Pipico Silva | Sem pesquisa |

### Londrina EC
Divisão em 2027: C

| Jogador no jogo | Conferência |
|---|---|
| Iago Teles | Sem pesquisa |

### São Bernardo FC
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Lucas Tocantins | Sem pesquisa |

### AD Confiança
Divisão em 2027: D

| Jogador no jogo | Conferência |
|---|---|
| Neto Oliveira | Sem pesquisa |

### Ypiranga FC
Divisão em 2027: C

| Jogador no jogo | Conferência |
|---|---|
| Zé Vitor | Sem pesquisa |

### Tombense FC
Divisão em 2027: D

| Jogador no jogo | Conferência |
|---|---|
| Igor Bahia | Sem pesquisa |

## No jogo: D

### Santa Cruz FC
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Thiago Galhardo | Sem pesquisa |
| João Pedro | Sem pesquisa |

### América FC-RN
Divisão em 2027: D

| Jogador no jogo | Conferência |
|---|---|
| Souza Silva | Sem pesquisa |

### Associação Portuguesa de Desportos
Divisão em 2027: D

| Jogador no jogo | Conferência |
|---|---|
| Cristiano Silva | Sem pesquisa |

### Paraná Clube
Divisão em 2027: não está nas listas A–D

| Jogador no jogo | Conferência |
|---|---|
| Eduardo Tanque | Sem pesquisa |

### Joinville EC
Divisão em 2027: D

| Jogador no jogo | Conferência |
|---|---|
| Marcinho Silva | Sem pesquisa |

### GE Brasil de Pelotas
Divisão em 2027: D

| Jogador no jogo | Conferência |
|---|---|
| Mayco Félix | Sem pesquisa |

### Treze FC
Divisão em 2027: D

| Jogador no jogo | Conferência |
|---|---|
| Thiaguinho Santos | Sem pesquisa |

### Manaus FC
Divisão em 2027: D

| Jogador no jogo | Conferência |
|---|---|
| Renanzinho Silva | Sem pesquisa |

### AA Aparecidense
Divisão em 2027: D

| Jogador no jogo | Conferência |
|---|---|
| Robert Lopes | Sem pesquisa |

### Brasiliense FC
Divisão em 2027: D

| Jogador no jogo | Conferência |
|---|---|
| Tobinha Souza | Sem pesquisa |

### AA Internacional de Limeira
Divisão em 2027: B

| Jogador no jogo | Conferência |
|---|---|
| Albano Júnior | Sem pesquisa |

### CS Sergipe
Divisão em 2027: D

| Jogador no jogo | Conferência |
|---|---|
| Renan Gorne | Sem pesquisa |

## No jogo: Argentina

### CA River Plate

| Jogador no jogo | Conferência |
|---|---|
| Franco Armani | Sem pesquisa |
| Germán Pezzella | Sem pesquisa |
| Marcos Acuña | Sem pesquisa |
| Gonzalo Montiel | Sem pesquisa |
| Enzo Pérez | Sem pesquisa |
| Franco Mastantuono | Sem pesquisa |
| Miguel Borja | Sem pesquisa |

### CA Boca Juniors

| Jogador no jogo | Conferência |
|---|---|
| Agustín Marchesín | Sem pesquisa |
| Marcos Rojo | Sem pesquisa |
| Luis Advíncula | Sem pesquisa |
| Ander Herrera | Sem pesquisa |
| Kevin Zenón | Sem pesquisa |
| Edinson Cavani | Sem pesquisa |

### Racing Club

| Jogador no jogo | Conferência |
|---|---|
| Gabriel Arias | Sem pesquisa |
| Santiago Sosa | Sem pesquisa |
| Adrián Martínez | Sem pesquisa |

### CA Independiente

| Jogador no jogo | Conferência |
|---|---|
| Rodrigo Rey | Sem pesquisa |
| Felipe Loyola | Sem pesquisa |
| Gabriel Ávalos | Sem pesquisa |

### CA San Lorenzo de Almagro

| Jogador no jogo | Conferência |
|---|---|
| Iker Muniain | Sem pesquisa |
| Jhohan Romaña | Sem pesquisa |

### Estudiantes de La Plata

| Jogador no jogo | Conferência |
|---|---|
| Santiago Ascacíbar | Sem pesquisa |
| Guido Carrillo | Sem pesquisa |
| Cristian Medina | Sem pesquisa |

## No jogo: América do Sul

### CA Peñarol

| Jogador no jogo | Conferência |
|---|---|
| Leonardo Fernández | Sem pesquisa |
| Maximiliano Silvera | Sem pesquisa |

### Club Nacional de Football

| Jogador no jogo | Conferência |
|---|---|
| Luis Mejía | Sem pesquisa |
| Nicolás López | Sem pesquisa |

### CSD Colo-Colo

| Jogador no jogo | Conferência |
|---|---|
| Brayan Cortés | Sem pesquisa |
| Arturo Vidal | Sem pesquisa |
| Javier Correa | Sem pesquisa |

### Atlético Nacional

| Jogador no jogo | Conferência |
|---|---|
| David Ospina | Sem pesquisa |
| Edwin Cardona | Sem pesquisa |
| Alfredo Morelos | Sem pesquisa |

### LDU Quito

| Jogador no jogo | Conferência |
|---|---|
| Alexander Domínguez | Sem pesquisa |
| Álex Arce | Sem pesquisa |

### Club Olimpia

| Jogador no jogo | Conferência |
|---|---|
| Gastón Olveira | Sem pesquisa |
| Derlis González | Sem pesquisa |

## No jogo: Europa

### Real Madrid CF

| Jogador no jogo | Conferência |
|---|---|
| Thibaut Courtois | Sem pesquisa |
| Éder Militão | Sem pesquisa |
| Antonio Rüdiger | Sem pesquisa |
| Federico Valverde | Sem pesquisa |
| Jude Bellingham | Sem pesquisa |
| Vinícius Júnior | Sem pesquisa |
| Rodrygo Goes | Sem pesquisa |
| Kylian Mbappé | Sem pesquisa |
| Endrick Felipe | Sem pesquisa |

### FC Barcelona

| Jogador no jogo | Conferência |
|---|---|
| Pau Cubarsí | Sem pesquisa |
| Ronald Araújo | Sem pesquisa |
| Pedri González | Sem pesquisa |
| Gavi Páez | Sem pesquisa |
| Lamine Yamal | Sem pesquisa |
| Raphinha Dias | Sem pesquisa |
| Robert Lewandowski | Sem pesquisa |

### Atlético de Madrid

| Jogador no jogo | Conferência |
|---|---|
| Jan Oblak | Sem pesquisa |
| José María Giménez | Sem pesquisa |
| Rodrigo De Paul | Sem pesquisa |
| Antoine Griezmann | Sem pesquisa |
| Julián Álvarez | Sem pesquisa |

### Athletic Club

| Jogador no jogo | Conferência |
|---|---|
| Unai Simón | Sem pesquisa |
| Oihan Sancet | Sem pesquisa |
| Nico Williams | Sem pesquisa |
| Iñaki Williams | Sem pesquisa |

### Real Sociedad

| Jogador no jogo | Conferência |
|---|---|
| Álex Remiro | Sem pesquisa |
| Martín Zubimendi | Sem pesquisa |
| Takefusa Kubo | Sem pesquisa |
| Mikel Oyarzabal | Sem pesquisa |

### Villarreal CF

| Jogador no jogo | Conferência |
|---|---|
| Álex Baena | Sem pesquisa |
| Gerard Moreno | Sem pesquisa |
| Dani Parejo | Sem pesquisa |

### Manchester City FC

| Jogador no jogo | Conferência |
|---|---|
| Ederson Moraes | Sem pesquisa |
| Rúben Dias | Sem pesquisa |
| Rodri Hernández | Sem pesquisa |
| Bernardo Silva | Sem pesquisa |
| Phil Foden | Sem pesquisa |
| Savinho Moreira | Sem pesquisa |
| Erling Haaland | Sem pesquisa |

### Liverpool FC

| Jogador no jogo | Conferência |
|---|---|
| Alisson Becker | Sem pesquisa |
| Virgil van Dijk | Sem pesquisa |
| Alexis Mac Allister | Sem pesquisa |
| Luis Díaz | Sem pesquisa |
| Mohamed Salah | Sem pesquisa |
| Darwin Núñez | Sem pesquisa |

### Arsenal FC

| Jogador no jogo | Conferência |
|---|---|
| David Raya | Sem pesquisa |
| William Saliba | Sem pesquisa |
| Gabriel Magalhães | Sem pesquisa |
| Declan Rice | Sem pesquisa |
| Martin Ødegaard | Sem pesquisa |
| Bukayo Saka | Sem pesquisa |
| Gabriel Martinelli | Sem pesquisa |

### Chelsea FC

| Jogador no jogo | Conferência |
|---|---|
| Reece James | Sem pesquisa |
| Moisés Caicedo | Sem pesquisa |
| Enzo Fernández | Sem pesquisa |
| Cole Palmer | Sem pesquisa |
| Nicolas Jackson | Sem pesquisa |

### Manchester United FC

| Jogador no jogo | Conferência |
|---|---|
| André Onana | Sem pesquisa |
| Lisandro Martínez | Sem pesquisa |
| Kobbie Mainoo | Sem pesquisa |
| Bruno Fernandes | Sem pesquisa |
| Alejandro Garnacho | Sem pesquisa |

### Tottenham Hotspur FC

| Jogador no jogo | Conferência |
|---|---|
| Guglielmo Vicario | Sem pesquisa |
| Cristian Romero | Sem pesquisa |
| James Maddison | Sem pesquisa |
| Son Heung-min | Sem pesquisa |
| Dominic Solanke | Sem pesquisa |

### Paris Saint-Germain

| Jogador no jogo | Conferência |
|---|---|
| Gianluigi Donnarumma | Sem pesquisa |
| Marquinhos Corrêa | Sem pesquisa |
| Willian Pacho | Sem pesquisa |
| Vitinha Ferreira | Sem pesquisa |
| Ousmane Dembélé | Sem pesquisa |
| Bradley Barcola | Sem pesquisa |

### Olympique de Marseille

| Jogador no jogo | Conferência |
|---|---|
| Gerónimo Rulli | Sem pesquisa |
| Pierre-Emile Højbjerg | Sem pesquisa |
| Adrien Rabiot | Sem pesquisa |
| Mason Greenwood | Sem pesquisa |

### AS Monaco

| Jogador no jogo | Conferência |
|---|---|
| Vanderson Campos | Sem pesquisa |
| Denis Zakaria | Sem pesquisa |
| Aleksandr Golovin | Sem pesquisa |

### Olympique Lyonnais

| Jogador no jogo | Conferência |
|---|---|
| Lucas Perri | Sem pesquisa |
| Rayan Cherki | Sem pesquisa |
| Alexandre Lacazette | Sem pesquisa |

### LOSC Lille

| Jogador no jogo | Conferência |
|---|---|
| Lucas Chevalier | Sem pesquisa |
| Angel Gomes | Sem pesquisa |
| Jonathan David | Sem pesquisa |

### OGC Nice

| Jogador no jogo | Conferência |
|---|---|
| Marcin Bułka | Sem pesquisa |
| Dante Bonfim | Sem pesquisa |
| Evann Guessand | Sem pesquisa |

### FC Bayern München

| Jogador no jogo | Conferência |
|---|---|
| Manuel Neuer | Sem pesquisa |
| Joshua Kimmich | Sem pesquisa |
| Jamal Musiala | Sem pesquisa |
| Harry Kane | Sem pesquisa |

### Bayer 04 Leverkusen

| Jogador no jogo | Conferência |
|---|---|
| Piero Hincapié | Sem pesquisa |
| Jeremie Frimpong | Sem pesquisa |
| Granit Xhaka | Sem pesquisa |
| Florian Wirtz | Sem pesquisa |

### Borussia Dortmund

| Jogador no jogo | Conferência |
|---|---|
| Gregor Kobel | Sem pesquisa |
| Nico Schlotterbeck | Sem pesquisa |
| Julian Brandt | Sem pesquisa |
| Serhou Guirassy | Sem pesquisa |

### RB Leipzig

| Jogador no jogo | Conferência |
|---|---|
| Xavi Simons | Sem pesquisa |
| Loïs Openda | Sem pesquisa |
| Benjamin Šeško | Sem pesquisa |

### Eintracht Frankfurt

| Jogador no jogo | Conferência |
|---|---|
| Kevin Trapp | Sem pesquisa |
| Mario Götze | Sem pesquisa |
| Hugo Ekitike | Sem pesquisa |

### VfB Stuttgart

| Jogador no jogo | Conferência |
|---|---|
| Alexander Nübel | Sem pesquisa |
| Angelo Stiller | Sem pesquisa |
| Deniz Undav | Sem pesquisa |

### FC Internazionale Milano

| Jogador no jogo | Conferência |
|---|---|
| Alessandro Bastoni | Sem pesquisa |
| Federico Dimarco | Sem pesquisa |
| Nicolò Barella | Sem pesquisa |
| Lautaro Martínez | Sem pesquisa |
| Marcus Thuram | Sem pesquisa |

### AC Milan

| Jogador no jogo | Conferência |
|---|---|
| Mike Maignan | Sem pesquisa |
| Theo Hernández | Sem pesquisa |
| Christian Pulisic | Sem pesquisa |
| Rafael Leão | Sem pesquisa |

### Juventus FC

| Jogador no jogo | Conferência |
|---|---|
| Michele Di Gregorio | Sem pesquisa |
| Bremer Silva | Sem pesquisa |
| Kenan Yıldız | Sem pesquisa |
| Dušan Vlahović | Sem pesquisa |

### SSC Napoli

| Jogador no jogo | Conferência |
|---|---|
| Giovanni Di Lorenzo | Sem pesquisa |
| Stanislav Lobotka | Sem pesquisa |
| Scott McTominay | Sem pesquisa |
| Romelu Lukaku | Sem pesquisa |

### Atalanta BC

| Jogador no jogo | Conferência |
|---|---|
| Éderson José | Sem pesquisa |
| Ademola Lookman | Sem pesquisa |
| Mateo Retegui | Sem pesquisa |

### AS Roma

| Jogador no jogo | Conferência |
|---|---|
| Lorenzo Pellegrini | Sem pesquisa |
| Paulo Dybala | Sem pesquisa |
| Artem Dovbyk | Sem pesquisa |

---

# Anexo C — CSV de elencos Europa 2027 (conteúdo integral)

```csv
liga,clube,clube_novo,jogador,posicao,idade,nacionalidade,conferencia
Premier League,Arsenal FC,não,David Raya,GOL,31,Espanha,Já no jogo
Premier League,Arsenal FC,não,Illan Meslier,GOL,26,França,Falta no jogo
Premier League,Arsenal FC,não,Kepa Arrizabalaga,GOL,32,Espanha,Falta no jogo
Premier League,Arsenal FC,não,Cristhian Mosquera,ZAG,22,Espanha,Falta no jogo
Premier League,Arsenal FC,não,Ezri Konsa,ZAG,29,Inglaterra,Falta no jogo
Premier League,Arsenal FC,não,Gabriel Magalhães,ZAG,29,Brasil,Já no jogo
Premier League,Arsenal FC,não,Piero Hincapié,ZAG,24,Equador,No jogo está no Bayer 04 Leverkusen: mover
Premier League,Arsenal FC,não,William Saliba,ZAG,25,França,Já no jogo
Premier League,Arsenal FC,não,Ben White,LD,29,Inglaterra,Falta no jogo
Premier League,Arsenal FC,não,Jurrien Timber,LD,25,Holanda,Falta no jogo
Premier League,Arsenal FC,não,Myles Lewis-Skelly,LE,20,Inglaterra,Falta no jogo
Premier League,Arsenal FC,não,Riccardo Calafiori,LE,24,Itália,Falta no jogo
Premier League,Arsenal FC,não,Martín Zubimendi,VOL,27,Espanha,No jogo está no Real Sociedad: mover
Premier League,Arsenal FC,não,Bruno Guimarães,MC,29,Brasil,Falta no jogo
Premier League,Arsenal FC,não,Declan Rice,MC,27,Inglaterra,Já no jogo
Premier League,Arsenal FC,não,Mikel Merino,MC,30,Espanha,Falta no jogo
Premier League,Arsenal FC,não,Eberechi Eze,MEI,28,Inglaterra,Falta no jogo
Premier League,Arsenal FC,não,Martin Ødegaard,MEI,28,Noruega,Já no jogo
Premier League,Arsenal FC,não,Bukayo Saka,PD,25,Inglaterra,Já no jogo
Premier League,Arsenal FC,não,Christos Tzolis,PE,24,Grécia,Falta no jogo
Premier League,Arsenal FC,não,Max Dowman,PD,17,Inglaterra,Falta no jogo
Premier League,Arsenal FC,não,Noni Madueke,PD,24,Inglaterra,Falta no jogo
Premier League,Arsenal FC,não,Kai Havertz,CA,27,Alemanha,Falta no jogo
Premier League,Arsenal FC,não,Viktor Gyökeres,CA,28,Suécia,Falta no jogo
Premier League,Aston Villa FC,sim,James Wright,GOL,22,Inglaterra,Falta no jogo
Premier League,Aston Villa FC,sim,Marco Bizot,GOL,35,Holanda,Falta no jogo
Premier League,Aston Villa FC,sim,Zion Suzuki,GOL,24,Japão,Falta no jogo
Premier League,Aston Villa FC,sim,Modou Keba Cisse,ZAG,21,Senegal,Falta no jogo
Premier League,Aston Villa FC,sim,Pau Torres,ZAG,29,Espanha,Falta no jogo
Premier League,Aston Villa FC,sim,Taylor Harwood-Bellis,ZAG,24,Inglaterra,Falta no jogo
Premier League,Aston Villa FC,sim,Tyrone Mings,ZAG,33,Inglaterra,Falta no jogo
Premier League,Aston Villa FC,sim,Victor Nilsson-Lindelöf,ZAG,32,Suécia,Falta no jogo
Premier League,Aston Villa FC,sim,Aaron Wan-Bissaka,LD,29,Congo DR,Falta no jogo
Premier League,Aston Villa FC,sim,Ian Maatsen,LE,24,Holanda,Falta no jogo
Premier League,Aston Villa FC,sim,Matteo Ruggeri,LE,24,Itália,Falta no jogo
Premier League,Aston Villa FC,sim,Matty Cash,LD,29,Polônia,Falta no jogo
Premier League,Aston Villa FC,sim,Amadou Onana,VOL,25,Bélgica,Falta no jogo
Premier League,Aston Villa FC,sim,Boubacar Kamara,VOL,27,França,Falta no jogo
Premier League,Aston Villa FC,sim,Lamare Bogarde,VOL,22,Holanda,Falta no jogo
Premier League,Aston Villa FC,sim,João Gomes,MC,25,Brasil,Falta no jogo
Premier League,Aston Villa FC,sim,Johan Manzambi,MC,21,Suíça,Falta no jogo
Premier League,Aston Villa FC,sim,John McGinn,MC,32,Escócia,Falta no jogo
Premier League,Aston Villa FC,sim,Leon Goretzka,MC,31,Alemanha,Falta no jogo
Premier League,Aston Villa FC,sim,Ross Barkley,MC,33,Inglaterra,Falta no jogo
Premier League,Aston Villa FC,sim,Alejandro Garnacho,PE,22,Argentina,No jogo está no Manchester United FC: mover
Premier League,Aston Villa FC,sim,Alysson,PD,20,Brasil,Falta no jogo
Premier League,Aston Villa FC,sim,Emiliano Buendía,PE,30,Argentina,Falta no jogo
Premier League,Aston Villa FC,sim,Ibrahim M'Baye,PD,18,Senegal,Falta no jogo
Premier League,Aston Villa FC,sim,Brian Madjo,CA,17,Luxembourg,Falta no jogo
Premier League,Aston Villa FC,sim,George Hemmings,CA*,19,Inglaterra,Falta no jogo
Premier League,Aston Villa FC,sim,Nicolas Jackson,CA,25,Senegal,No jogo está no Chelsea FC: mover
Premier League,Aston Villa FC,sim,Tammy Abraham,CA,29,Inglaterra,Falta no jogo
Premier League,Aston Villa FC,sim,Bradley Burrowes,MEI,18,,Falta no jogo · só no FPL
Premier League,Aston Villa FC,sim,Triston Rowe,DEF,20,,Falta no jogo · só no FPL
Premier League,AFC Bournemouth,sim,Đorđe Petrović,GOL,27,Sérvia,Falta no jogo
Premier League,AFC Bournemouth,sim,Fraser Forster,GOL,38,Inglaterra,Falta no jogo
Premier League,AFC Bournemouth,sim,Michele Di Gregorio,GOL,29,Itália,No jogo está no Juventus FC: mover
Premier League,AFC Bournemouth,sim,Antonio Silva,ZAG*,23,Portugal,Falta no jogo
Premier League,AFC Bournemouth,sim,Bafodé Diakité,ZAG,25,França,Falta no jogo
Premier League,AFC Bournemouth,sim,James Hill,ZAG,24,Inglaterra,Falta no jogo
Premier League,AFC Bournemouth,sim,Veljko Milosavljević,ZAG,19,Sérvia,Falta no jogo
Premier League,AFC Bournemouth,sim,Adam Smith,LD,35,Inglaterra,Falta no jogo
Premier League,AFC Bournemouth,sim,Adrien Truffert,LE,25,França,Falta no jogo
Premier League,AFC Bournemouth,sim,Juanlu,LD,23,Espanha,Falta no jogo
Premier League,AFC Bournemouth,sim,Julian Araujo,LD,25,Estados Unidos,Falta no jogo
Premier League,AFC Bournemouth,sim,Julio Soler,LE,21,Argentina,Falta no jogo
Premier League,AFC Bournemouth,sim,Max Aarons,LD,26,Inglaterra,Falta no jogo · fora do FPL (conferir)
Premier League,AFC Bournemouth,sim,Tyler Adams,VOL,27,Estados Unidos,Falta no jogo
Premier League,AFC Bournemouth,sim,Alex Scott,MC,23,Inglaterra,Falta no jogo
Premier League,AFC Bournemouth,sim,Alex Toth,MC,21,Hungria,Falta no jogo
Premier League,AFC Bournemouth,sim,Lewis Cook,MC,29,Inglaterra,Falta no jogo
Premier League,AFC Bournemouth,sim,Ryan Christie,MC,31,Escócia,Falta no jogo
Premier League,AFC Bournemouth,sim,Justin Kluivert,MEI,27,Holanda,Falta no jogo
Premier League,AFC Bournemouth,sim,Marcus Tavernier,MEI,27,Inglaterra,Falta no jogo
Premier League,AFC Bournemouth,sim,Amine Adli,PE,26,Marrocos,Falta no jogo
Premier League,AFC Bournemouth,sim,Ben Doak,PD,21,Escócia,Falta no jogo
Premier League,AFC Bournemouth,sim,David Brooks,PD,29,País de Gales,Falta no jogo
Premier League,AFC Bournemouth,sim,Rayan,PD,20,Brasil,Falta no jogo
Premier League,AFC Bournemouth,sim,Alvaro Rodriguez,CA,22,Espanha,Falta no jogo
Premier League,AFC Bournemouth,sim,Daniel Jebbison,CA*,23,Canadá,Falta no jogo
Premier League,AFC Bournemouth,sim,Eli Kroupi,CA,20,França,Falta no jogo
Premier League,AFC Bournemouth,sim,Evanilson,CA,27,Brasil,Falta no jogo
Premier League,Brentford FC,sim,Caoimhin Kelleher,GOL,28,Irlanda,Falta no jogo
Premier League,Brentford FC,sim,Ellery Balcombe,GOL,27,Inglaterra,Falta no jogo
Premier League,Brentford FC,sim,Hákon Rafn Valdimarsson,GOL,25,Islândia,Falta no jogo
Premier League,Brentford FC,sim,Aaron Hickey,ZAG*,24,Escócia,Falta no jogo
Premier League,Brentford FC,sim,Benjamin Fredrick,ZAG,21,Nigéria,Falta no jogo
Premier League,Brentford FC,sim,El Hadji Malick Diouf,ZAG*,22,Senegal,Falta no jogo
Premier League,Brentford FC,sim,Jannik Schuster,ZAG,20,Áustria,Falta no jogo
Premier League,Brentford FC,sim,Ji-soo Kim,ZAG,22,Coreia do Sul,Falta no jogo
Premier League,Brentford FC,sim,Kristoffer Ajer,ZAG,28,Noruega,Falta no jogo
Premier League,Brentford FC,sim,Nathan Collins,ZAG,25,Irlanda,Falta no jogo
Premier League,Brentford FC,sim,Sepp van den Berg,ZAG,25,Holanda,Falta no jogo
Premier League,Brentford FC,sim,Michael Kayode,LD,22,Itália,Falta no jogo
Premier League,Brentford FC,sim,Rico Henry,LE,29,Jamaica,Falta no jogo
Premier League,Brentford FC,sim,Vitaly Janelt,VOL,28,Alemanha,Falta no jogo
Premier League,Brentford FC,sim,Josh Dasilva,MC,28,Inglaterra,Falta no jogo
Premier League,Brentford FC,sim,Mamadou Sangare,MC,24,Mali,Falta no jogo
Premier League,Brentford FC,sim,Mathias Jensen,MC,30,Dinamarca,Falta no jogo
Premier League,Brentford FC,sim,Yegor Yarmolyuk,MC,22,Ucrânia,Falta no jogo
Premier League,Brentford FC,sim,Antoni Milambo,MEI,21,Holanda,Falta no jogo
Premier League,Brentford FC,sim,Fabio Carvalho,MEI,24,Portugal,Falta no jogo
Premier League,Brentford FC,sim,Mikkel Damsgaard,MEI,26,Dinamarca,Falta no jogo
Premier League,Brentford FC,sim,Dango Ouattara,PD,24,Burkina Faso,Falta no jogo
Premier League,Brentford FC,sim,Gustavo Gomes,PE,21,Brasil,Falta no jogo
Premier League,Brentford FC,sim,Jaidon Anthony,PE,27,Inglaterra,Falta no jogo
Premier League,Brentford FC,sim,Keane Lewis-Potter,PE,25,Inglaterra,Falta no jogo
Premier League,Brentford FC,sim,Kevin Schade,PE,25,Alemanha,Falta no jogo
Premier League,Brentford FC,sim,Callum Wilson,CA,34,Inglaterra,Falta no jogo
Premier League,Brentford FC,sim,Kaye Furo,CA,19,Bélgica,Falta no jogo
Premier League,Brentford FC,sim,Thiago,CA,25,Brasil,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Bart Verbruggen,GOL,24,Holanda,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Jason Steele,GOL,36,Inglaterra,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Thomas McGill,GOL,26,Inglaterra,Falta no jogo · fora do FPL (conferir)
Premier League,Brighton & Hove Albion FC,sim,Lewis Dunk,ZAG,35,Inglaterra,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Luka Vušković,ZAG,19,Croácia,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Michael Svoboda,ZAG,28,Áustria,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Olivier Boscagli,ZAG,29,França,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Pascal Struijk,ZAG,27,Holanda,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Costinha,LD,26,Portugal,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Ferdi Kadıoğlu,LE,27,Turquia,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Jaouen Hadjam,LE,23,Argélia,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Mats Wieffer,LD,27,Holanda,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Maxim De Cuyper,LE,26,Bélgica,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Chema Andrés,VOL,21,Espanha,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Jack Hinshelwood,VOL,21,Inglaterra,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Diego Gómez,MC,23,Paraguai,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Malick Yalcouyé,MC,21,Mali,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Matt O'Riley,MC,26,Dinamarca,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Pascal Groß,MC,35,Alemanha,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Yasin Ayari,MC,23,Suécia,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Kaoru Mitoma,PE,29,Japão,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Yankubah Minteh,PD,22,Gambia,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Zadok Yohanna,PD,19,Nigéria,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Charalampos Kostoulas,CA,19,Grécia,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Evan Ferguson,CA,22,Irlanda,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Femi Azeez,CA*,25,Inglaterra,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Georginio Rutter,CA,24,França,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Ibrahim Osman,CA*,22,Gana,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Promise Akinpelu,CA,25,Canadá,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Stefanos Tzimas,CA,20,Grécia,Falta no jogo
Premier League,Brighton & Hove Albion FC,sim,Diego Coppola,DEF,conferir,,Falta no jogo · só no FPL
Premier League,Brighton & Hove Albion FC,sim,Nehemiah Oriola,MEI,19,,Falta no jogo · só no FPL
Premier League,Brighton & Hove Albion FC,sim,Younes Ibrahim,MEI,18,,Falta no jogo · só no FPL
Premier League,Chelsea FC,não,Emiliano Martínez,GOL,34,Argentina,Falta no jogo
Premier League,Chelsea FC,não,Gabriel Slonina,GOL,22,Estados Unidos,Falta no jogo · fora do FPL (conferir)
Premier League,Chelsea FC,não,Mike Penders,GOL,21,Bélgica,Falta no jogo
Premier League,Chelsea FC,não,Teddy Sharman-Lowe,GOL*,23,Inglaterra,Falta no jogo
Premier League,Chelsea FC,não,Aaron Anselmino,ZAG,21,Argentina,Falta no jogo
Premier League,Chelsea FC,não,Levi Colwill,ZAG,23,Inglaterra,Falta no jogo
Premier League,Chelsea FC,não,Maxence Lacroix,ZAG,26,França,Falta no jogo
Premier League,Chelsea FC,não,Wesley Fofana,ZAG,26,França,Falta no jogo
Premier League,Chelsea FC,não,Jorrel Hato,LE,20,Holanda,Falta no jogo
Premier League,Chelsea FC,não,Josh Acheampong,LD,20,Inglaterra,Falta no jogo
Premier League,Chelsea FC,não,Malo Gusto,LD,23,França,Falta no jogo
Premier League,Chelsea FC,não,Marco Palestra,LD,21,Itália,Falta no jogo
Premier League,Chelsea FC,não,Pep Chavarría,LE,28,Espanha,Falta no jogo
Premier League,Chelsea FC,não,Reece James,LD,27,Inglaterra,Já no jogo
Premier League,Chelsea FC,não,Jordan Henderson,VOL,36,Inglaterra,Falta no jogo
Premier League,Chelsea FC,não,Moisés Caicedo,VOL,25,Equador,Já no jogo
Premier League,Chelsea FC,não,Romeo Lavia,VOL,22,Bélgica,Falta no jogo
Premier League,Chelsea FC,não,Chizzy Ezenwata,MC*,18,Inglaterra,Falta no jogo · fora do FPL (conferir)
Premier League,Chelsea FC,não,Mahdi Nicoll-Jazuli,MC*,16,Inglaterra,Falta no jogo
Premier League,Chelsea FC,não,Valentin Barco,MC,22,Argentina,Falta no jogo
Premier League,Chelsea FC,não,Cole Palmer,MEI,24,Inglaterra,Já no jogo
Premier League,Chelsea FC,não,Morgan Rogers,MEI,24,Inglaterra,Falta no jogo
Premier League,Chelsea FC,não,Estevao,PD,19,Brasil,Falta no jogo
Premier League,Chelsea FC,não,Geovany Quenda,PD,19,Guinea-Bissau,Falta no jogo
Premier League,Chelsea FC,não,Jamie Bynoe-Gittens,PE,22,Inglaterra,Falta no jogo
Premier League,Chelsea FC,não,Pedro Neto,PD,26,Portugal,Falta no jogo
Premier League,Chelsea FC,não,Danny Welbeck,CA,36,Inglaterra,Falta no jogo
Premier League,Chelsea FC,não,Emanuel Emegha,CA,23,Holanda,Falta no jogo
Premier League,Chelsea FC,não,João Pedro,CA,25,Brasil,Falta no jogo
Premier League,Chelsea FC,não,Shumaira Mheuka,ATA,conferir,,Falta no jogo · só no FPL
Premier League,Chelsea FC,não,Olutayo Subuloye,DEF,19,,Falta no jogo · só no FPL
Premier League,Coventry City FC,sim,Ben Wilson,GOL*,34,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Carl Rushworth,GOL,25,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Daniel Bentley,GOL,33,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Aurele Amenda,ZAG,23,Suíça,Falta no jogo
Premier League,Coventry City FC,sim,Bobby Thomas,ZAG*,25,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Ethan Pinnock,ZAG,33,Jamaica,Falta no jogo
Premier League,Coventry City FC,sim,Jake Bidwell,ZAG*,33,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Joel Latibeaudiere,ZAG,26,Jamaica,Falta no jogo
Premier League,Coventry City FC,sim,Kaine Kesler,ZAG*,24,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Luke Woolfenden,ZAG,28,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Milan van Ewijk,ZAG*,26,Holanda,Falta no jogo
Premier League,Coventry City FC,sim,Stephen Mfuni,ZAG,18,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Jay Dasilva,LE,28,País de Gales,Falta no jogo
Premier League,Coventry City FC,sim,Caleb Yirenkyi,MC,20,Gana,Falta no jogo
Premier League,Coventry City FC,sim,Frank Onyeka,MC,28,Nigéria,Falta no jogo
Premier League,Coventry City FC,sim,Gustavo Hamer,MC*,29,Holanda,Falta no jogo
Premier League,Coventry City FC,sim,Jack Rudoni,MC*,25,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Josh Eccles,MC*,26,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Matt Grimes,MC*,31,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Victor Torp,MC*,27,Dinamarca,Falta no jogo
Premier League,Coventry City FC,sim,Loum Tchaouna,PD,23,França,Falta no jogo
Premier League,Coventry City FC,sim,Yann Gboho,PE,25,França,Falta no jogo
Premier League,Coventry City FC,sim,Brandon Thomas-Asante,CA,28,Gana,Falta no jogo
Premier League,Coventry City FC,sim,Ellis Simms,CA*,25,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Ephron Mason-Clark,CA*,27,Inglaterra,Falta no jogo
Premier League,Coventry City FC,sim,Haji Wright,CA,28,Estados Unidos,Falta no jogo
Premier League,Coventry City FC,sim,Sidiki Cherif,CA,20,Guiné,Falta no jogo
Premier League,Coventry City FC,sim,Taiwo Awoniyi,CA,29,Nigéria,Falta no jogo
Premier League,Coventry City FC,sim,Tatsuhiro Sakamoto,CA*,30,Japão,Falta no jogo
Premier League,Coventry City FC,sim,George Shepherd,MEI,conferir,,Falta no jogo · só no FPL
Premier League,Crystal Palace FC,sim,Dean Henderson,GOL,29,Inglaterra,Falta no jogo
Premier League,Crystal Palace FC,sim,Remi Matthews,GOL,32,Inglaterra,Falta no jogo
Premier League,Crystal Palace FC,sim,Walter Benítez,GOL*,33,Argentina,Falta no jogo
Premier League,Crystal Palace FC,sim,Axel Disasi,ZAG,28,França,Falta no jogo
Premier League,Crystal Palace FC,sim,Chadi Riad,ZAG,23,Marrocos,Falta no jogo
Premier League,Crystal Palace FC,sim,Chris Richards,ZAG,26,Estados Unidos,Falta no jogo
Premier League,Crystal Palace FC,sim,Honest Ahanor,ZAG,18,Itália,Falta no jogo
Premier League,Crystal Palace FC,sim,Jaydee Canvot,ZAG,20,França,Falta no jogo
Premier League,Crystal Palace FC,sim,Takehiro Tomiyasu,ZAG,28,Japão,Falta no jogo
Premier League,Crystal Palace FC,sim,Ben Chilwell,LE,30,Inglaterra,Falta no jogo
Premier League,Crystal Palace FC,sim,Óscar Mingueza,LD,27,Espanha,Falta no jogo
Premier League,Crystal Palace FC,sim,Tyrick Mitchell,LE,27,Inglaterra,Falta no jogo
Premier League,Crystal Palace FC,sim,Cheick Doucouré,VOL,26,Mali,Falta no jogo
Premier League,Crystal Palace FC,sim,Jefferson Lerma,VOL,32,Colômbia,Falta no jogo
Premier League,Crystal Palace FC,sim,Adam Wharton,MC*,22,Inglaterra,Falta no jogo
Premier League,Crystal Palace FC,sim,Quinten Timber,MC,25,Holanda,Falta no jogo
Premier League,Crystal Palace FC,sim,Will Hughes,MC,31,Inglaterra,Falta no jogo
Premier League,Crystal Palace FC,sim,Daichi Kamada,MEI,30,Japão,Falta no jogo
Premier League,Crystal Palace FC,sim,Anan Khalaili,PD,22,Israel,Falta no jogo
Premier League,Crystal Palace FC,sim,Darío Osorio,PD,22,Chile,Falta no jogo
Premier League,Crystal Palace FC,sim,Dwight McNeil,PE,27,Inglaterra,Falta no jogo
Premier League,Crystal Palace FC,sim,Evann Guessand,PD,25,Costa do Marfim,No jogo está no OGC Nice: mover
Premier League,Crystal Palace FC,sim,Ismaïla Sarr,PD,28,Senegal,Falta no jogo
Premier League,Crystal Palace FC,sim,Yeremi Pino,PD,24,Espanha,Falta no jogo
Premier League,Crystal Palace FC,sim,Zavier Gozo,PD,19,Estados Unidos,Falta no jogo
Premier League,Crystal Palace FC,sim,Eddie Nketiah,CA,27,Inglaterra,Falta no jogo
Premier League,Crystal Palace FC,sim,Jean-Philippe Mateta,CA,29,França,Falta no jogo
Premier League,Crystal Palace FC,sim,Jørgen Strand Larsen,CA,26,Noruega,Falta no jogo
Premier League,Crystal Palace FC,sim,Joél Drakes-Thomas,MEI,17,,Falta no jogo · só no FPL
Premier League,Everton FC,sim,Jordan Pickford,GOL,32,Inglaterra,Falta no jogo
Premier League,Everton FC,sim,Mark Travers,GOL,27,Irlanda,Falta no jogo
Premier League,Everton FC,sim,Thomas King,GOL,31,País de Gales,Falta no jogo
Premier League,Everton FC,sim,James Tarkowski,ZAG,34,Inglaterra,Falta no jogo
Premier League,Everton FC,sim,Jarrad Branthwaite,ZAG,24,Inglaterra,Falta no jogo
Premier League,Everton FC,sim,Michael Keane,ZAG,33,Inglaterra,Falta no jogo
Premier League,Everton FC,sim,Ainsley Maitland-Niles,LD,29,Inglaterra,Falta no jogo
Premier League,Everton FC,sim,Jake O'Brien,LD,25,Irlanda,Falta no jogo
Premier League,Everton FC,sim,Vitalii Mykolenko,LE,27,Ucrânia,Falta no jogo
Premier League,Everton FC,sim,Christian Nørgaard,VOL,32,Dinamarca,Falta no jogo
Premier League,Everton FC,sim,James Garner,VOL,25,Inglaterra,Falta no jogo
Premier League,Everton FC,sim,Carlos Alcaraz,MC,24,Argentina,Falta no jogo
Premier League,Everton FC,sim,Harrison Armstrong,MC,19,Inglaterra,Falta no jogo
Premier League,Everton FC,sim,Hayden Hackney,MC*,24,Inglaterra,Falta no jogo
Premier League,Everton FC,sim,Kiernan Dewsbury Hall,MC,28,Inglaterra,Falta no jogo
Premier League,Everton FC,sim,Merlin Röhl,MEI,24,Alemanha,Falta no jogo
Premier League,Everton FC,sim,Brennan Johnson,PD,25,País de Gales,Falta no jogo
Premier League,Everton FC,sim,Jack Grealish,PE,31,Inglaterra,Falta no jogo
Premier League,Everton FC,sim,Tyler Dibling,PD,20,Inglaterra,Falta no jogo
Premier League,Everton FC,sim,Tyrique George,PE,20,Inglaterra,Falta no jogo
Premier League,Everton FC,sim,Briaden Graham,CA,19,Irlanda do Norte,Falta no jogo
Premier League,Everton FC,sim,Thierno Barry,CA*,26,França,Falta no jogo
Premier League,Fulham FC,sim,Alex Borto,GOL*,23,Estados Unidos,Falta no jogo · fora do FPL (conferir)
Premier League,Fulham FC,sim,Benjamin Lecomte,GOL,35,França,Falta no jogo
Premier League,Fulham FC,sim,Bernd Leno,GOL,34,Alemanha,Falta no jogo
Premier League,Fulham FC,sim,Calvin Bassey,ZAG,27,Nigéria,Falta no jogo
Premier League,Fulham FC,sim,David Affengruber,ZAG,25,Áustria,Falta no jogo
Premier League,Fulham FC,sim,Joachim Andersen,ZAG,30,Dinamarca,Falta no jogo
Premier League,Fulham FC,sim,Jorge Cuenca,ZAG,27,Espanha,Falta no jogo
Premier League,Fulham FC,sim,Antonee Robinson,LE,29,Estados Unidos,Falta no jogo
Premier League,Fulham FC,sim,Kenny Tete,LD,31,Holanda,Falta no jogo
Premier League,Fulham FC,sim,Ryan Sessegnon,LE,26,Inglaterra,Falta no jogo
Premier League,Fulham FC,sim,Timothy Castagne,LD,31,Bélgica,Falta no jogo
Premier League,Fulham FC,sim,Sander Berge,VOL,28,Noruega,Falta no jogo
Premier League,Fulham FC,sim,Shea Charles,VOL,23,Irlanda do Norte,Falta no jogo
Premier League,Fulham FC,sim,Harrison Reed,MC,31,Inglaterra,Falta no jogo
Premier League,Fulham FC,sim,Hugo Larsson,MC,22,Suécia,Falta no jogo
Premier League,Fulham FC,sim,Manuel Angel,MC,22,Espanha,Falta no jogo
Premier League,Fulham FC,sim,Tom Cairney,MC,35,Inglaterra,Falta no jogo
Premier League,Fulham FC,sim,César Palacios,MEI,22,Espanha,Falta no jogo
Premier League,Fulham FC,sim,Emile Smith Rowe,MEI,26,Inglaterra,Falta no jogo
Premier League,Fulham FC,sim,Joshua King,MEI,19,Inglaterra,Falta no jogo
Premier League,Fulham FC,sim,Alex Iwobi,PE,30,Nigéria,Falta no jogo
Premier League,Fulham FC,sim,Kevin Santos,PE,23,Brasil,Falta no jogo
Premier League,Fulham FC,sim,Oscar Bobb,PD,23,Noruega,Falta no jogo
Premier League,Fulham FC,sim,Gonzalo García,CA,22,Espanha,Falta no jogo
Premier League,Fulham FC,sim,Jonah Kusi-Asare,CA,19,Suécia,Falta no jogo
Premier League,Fulham FC,sim,Rodrigo Muniz,CA,25,Brasil,Falta no jogo
Premier League,Fulham FC,sim,Macaulay Zepa,MEI,18,,Falta no jogo · só no FPL
Premier League,Hull City AFC,sim,Dillon Phillips,GOL*,31,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,Jack Butland,GOL,33,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,Konstantinos Tzolakis,GOL,24,Grécia,Falta no jogo
Premier League,Hull City AFC,sim,Charlie Hughes,ZAG*,23,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,John Egan,ZAG,34,Irlanda,Falta no jogo
Premier League,Hull City AFC,sim,Lewie Coyle,ZAG*,31,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,Lucas Herrington,ZAG,19,Austrália,Falta no jogo
Premier League,Hull City AFC,sim,Nobel Mendy,ZAG*,22,Senegal,Falta no jogo
Premier League,Hull City AFC,sim,Paddy McNair,ZAG,31,Irlanda do Norte,Falta no jogo
Premier League,Hull City AFC,sim,Ryan John Giles,ZAG*,26,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,Semi Ajayi,ZAG,33,Nigéria,Falta no jogo
Premier League,Hull City AFC,sim,Brooke Norton-Cuffy,LD,22,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,Matt Targett,LE,31,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,Lucas Gourna-Douath,VOL,23,França,Falta no jogo
Premier League,Hull City AFC,sim,Ben Robinson,MC*,18,Inglaterra,Falta no jogo · fora do FPL (conferir)
Premier League,Hull City AFC,sim,Christos Mouzakitis,MC,20,Grécia,Falta no jogo
Premier League,Hull City AFC,sim,Darko Gyabi,MC*,22,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,Eliot Matazo,MC,24,Bélgica,Falta no jogo
Premier League,Hull City AFC,sim,Hidemasa Morita,MC,31,Japão,Falta no jogo
Premier League,Hull City AFC,sim,Jens Hjertö-Dahl,MC,21,Noruega,Falta no jogo
Premier League,Hull City AFC,sim,Matt Crooks,MC*,32,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,Óscar Zambrano,MC*,22,Equador,Falta no jogo
Premier League,Hull City AFC,sim,Regan Slater,MC*,27,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,Tim Iroegbunam,MC*,24,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,Kieran Dowell,MEI,29,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,Abdülkadir Ömür,PD,27,Turquia,Falta no jogo
Premier League,Hull City AFC,sim,Elliot Stroud,PE,24,Suécia,Falta no jogo
Premier League,Hull City AFC,sim,Mohamed Ali Cho,PD,22,França,Falta no jogo
Premier League,Hull City AFC,sim,Mohamed Belloumi,PD,24,Argélia,Falta no jogo
Premier League,Hull City AFC,sim,Ilyas Ansah,CA,22,Alemanha,Falta no jogo
Premier League,Hull City AFC,sim,Joe Gelhardt,CA*,24,Inglaterra,Falta no jogo
Premier League,Hull City AFC,sim,Oliver McBurnie,CA,30,Escócia,Falta no jogo
Premier League,Hull City AFC,sim,Robinio Vaz,CA,19,França,Falta no jogo
Premier League,Hull City AFC,sim,Sorba Thomas,CA*,27,País de Gales,Falta no jogo
Premier League,Hull City AFC,sim,Cathal McCarthy,DEF,conferir,,Falta no jogo · só no FPL
Premier League,Ipswich Town FC,sim,Alex Palmer,GOL,30,Inglaterra,Falta no jogo
Premier League,Ipswich Town FC,sim,Christian Walton,GOL,31,Inglaterra,Falta no jogo
Premier League,Ipswich Town FC,sim,David Button,GOL*,37,Inglaterra,Falta no jogo
Premier League,Ipswich Town FC,sim,Kjell Scherpen,GOL,26,Holanda,Falta no jogo
Premier League,Ipswich Town FC,sim,Cédric Kipré,ZAG,30,Costa do Marfim,Falta no jogo
Premier League,Ipswich Town FC,sim,Dara O'Shea,ZAG,27,Irlanda,Falta no jogo
Premier League,Ipswich Town FC,sim,Darnell Furlong,ZAG*,31,Inglaterra,Falta no jogo
Premier League,Ipswich Town FC,sim,Issa Diop,ZAG,29,França,Falta no jogo
Premier League,Ipswich Town FC,sim,Jacob Greaves,ZAG,26,Inglaterra,Falta no jogo
Premier League,Ipswich Town FC,sim,Abdoul Ouattara,LD,21,Costa do Marfim,Falta no jogo
Premier League,Ipswich Town FC,sim,Leif Davis,LE,27,Inglaterra,Falta no jogo
Premier League,Ipswich Town FC,sim,Azor Matusiwa,VOL,28,Holanda,Falta no jogo
Premier League,Ipswich Town FC,sim,Florentino,VOL,27,Portugal,Falta no jogo
Premier League,Ipswich Town FC,sim,Exequiel Palacios,MC,28,Argentina,Falta no jogo
Premier League,Ipswich Town FC,sim,Jack Taylor,MC,28,Irlanda,Falta no jogo
Premier League,Ipswich Town FC,sim,Marcelino Núñez,MC,26,Chile,Falta no jogo
Premier League,Ipswich Town FC,sim,Saša Lukić,MC,30,Sérvia,Falta no jogo
Premier League,Ipswich Town FC,sim,Anis Mehmeti,MEI,25,Albania,Falta no jogo
Premier League,Ipswich Town FC,sim,Julio Enciso,MEI,22,Paraguai,Falta no jogo
Premier League,Ipswich Town FC,sim,Abdul Issahaku,PD,22,Gana,Falta no jogo
Premier League,Ipswich Town FC,sim,Daizen Maeda,PE,29,Japão,Falta no jogo
Premier League,Ipswich Town FC,sim,Jack Clarke,PE,26,Inglaterra,Falta no jogo
Premier League,Ipswich Town FC,sim,Jaden Philogene-Bidace,PE,24,Inglaterra,Falta no jogo
Premier League,Ipswich Town FC,sim,Kasey McAteer,PD,25,Irlanda,Falta no jogo
Premier League,Ipswich Town FC,sim,Sindre Egeli,PD,20,Noruega,Falta no jogo
Premier League,Ipswich Town FC,sim,Chuba Akpom,CA,31,Inglaterra,Falta no jogo
Premier League,Ipswich Town FC,sim,Emersonn,CA,22,Brasil,Falta no jogo
Premier League,Ipswich Town FC,sim,Zian Flemming,CA,28,Holanda,Falta no jogo
Premier League,Leeds United FC,sim,Alex Cairns,GOL,33,Inglaterra,Falta no jogo
Premier League,Leeds United FC,sim,James Trafford,GOL,24,Inglaterra,Falta no jogo
Premier League,Leeds United FC,sim,Michael Zetterer,GOL,31,Alemanha,Falta no jogo
Premier League,Leeds United FC,sim,Jaka Bijol,ZAG,27,Eslovênia,Falta no jogo
Premier League,Leeds United FC,sim,Joe Rodon,ZAG,29,País de Gales,Falta no jogo
Premier League,Leeds United FC,sim,Nico Elvedi,ZAG,30,Suíça,Falta no jogo
Premier League,Leeds United FC,sim,Tarik Muharemović,ZAG,23,Bosnia-Herzegovina,Falta no jogo
Premier League,Leeds United FC,sim,Gabriel Gudmundsson,LE,27,Suécia,Falta no jogo
Premier League,Leeds United FC,sim,James Justin,LD,28,Inglaterra,Falta no jogo
Premier League,Leeds United FC,sim,Jayden Bogle,LD,26,Inglaterra,Falta no jogo
Premier League,Leeds United FC,sim,Melvin Bard,LE,26,França,Falta no jogo
Premier League,Leeds United FC,sim,Anton Stach,VOL,28,Alemanha,Falta no jogo
Premier League,Leeds United FC,sim,Ethan Ampadu,VOL,26,País de Gales,Falta no jogo
Premier League,Leeds United FC,sim,Ilia Gruev,VOL,26,Bulgaria,Falta no jogo
Premier League,Leeds United FC,sim,Ao Tanaka,MC,28,Japão,Falta no jogo
Premier League,Leeds United FC,sim,Callum Mills,MC*,18,Inglaterra,Falta no jogo · fora do FPL (conferir)
Premier League,Leeds United FC,sim,Sean Longstaff,MC,29,Inglaterra,Falta no jogo
Premier League,Leeds United FC,sim,Brenden Aaronson,MEI,26,Estados Unidos,Falta no jogo
Premier League,Leeds United FC,sim,Daniel James,PD,29,País de Gales,Falta no jogo
Premier League,Leeds United FC,sim,Harry Wilson,PD,29,País de Gales,Falta no jogo
Premier League,Leeds United FC,sim,Jean Bahoya,PE,21,França,Falta no jogo
Premier League,Leeds United FC,sim,Noah Okafor,PE,26,Suíça,Falta no jogo
Premier League,Leeds United FC,sim,Dominic Calvert-Lewin,CA,29,Inglaterra,Falta no jogo
Premier League,Leeds United FC,sim,Lukas Nmecha,CA,28,Alemanha,Falta no jogo
Premier League,Leeds United FC,sim,Mateo Fernandez,CA,23,Espanha,Falta no jogo
Premier League,Leeds United FC,sim,Jayden Lienou,DEF,18,,Falta no jogo · só no FPL
Premier League,Leeds United FC,sim,Alfie Cresswell,MEI,19,,Falta no jogo · só no FPL
Premier League,Liverpool FC,não,Alisson Becker,GOL,34,Brasil,Já no jogo
Premier League,Liverpool FC,não,Freddie Woodman,GOL,29,Inglaterra,Falta no jogo
Premier League,Liverpool FC,não,Giorgi Mamardashvili,GOL,26,Georgia,Falta no jogo
Premier League,Liverpool FC,não,Harvey Davies,GOL,23,Inglaterra,Falta no jogo
Premier League,Liverpool FC,não,Vítězslav Jaroš,GOL,25,Tchéquia,Falta no jogo
Premier League,Liverpool FC,não,Giovanni Leoni,ZAG,20,Itália,Falta no jogo
Premier League,Liverpool FC,não,Jeremy Jacquet,ZAG,21,França,Falta no jogo
Premier League,Liverpool FC,não,Joe Gomez,ZAG,29,Inglaterra,Falta no jogo
Premier League,Liverpool FC,não,Luke Chambers,ZAG*,22,Inglaterra,Falta no jogo · fora do FPL (conferir)
Premier League,Liverpool FC,não,Ronald Araújo,ZAG,27,Uruguai,No jogo está no FC Barcelona: mover
Premier League,Liverpool FC,não,Virgil van Dijk,ZAG,35,Holanda,Já no jogo
Premier League,Liverpool FC,não,Conor Bradley,LD,23,Irlanda do Norte,Falta no jogo
Premier League,Liverpool FC,não,Jeremie Frimpong,LD,26,Holanda,No jogo está no Bayer 04 Leverkusen: mover
Premier League,Liverpool FC,não,Kostas Tsimikas,LE,30,Grécia,Falta no jogo
Premier League,Liverpool FC,não,Milos Kerkez,LE,23,Hungria,Falta no jogo
Premier League,Liverpool FC,não,James McConnell,VOL,22,Inglaterra,Falta no jogo
Premier League,Liverpool FC,não,Ryan Gravenberch,VOL,24,Holanda,Falta no jogo
Premier League,Liverpool FC,não,Wataru Endō,VOL,33,Japão,Falta no jogo
Premier League,Liverpool FC,não,Alexis Mac Allister,MC,28,Argentina,Já no jogo
Premier League,Liverpool FC,não,Trey Nyoni,MC,19,Inglaterra,Falta no jogo
Premier League,Liverpool FC,não,Dominik Szoboszlai,MEI,26,Hungria,Falta no jogo
Premier League,Liverpool FC,não,Florian Wirtz,MEI,23,Alemanha,No jogo está no Bayer 04 Leverkusen: mover
Premier League,Liverpool FC,não,Bradley Barcola,PE,24,França,No jogo está no Paris Saint-Germain: mover
Premier League,Liverpool FC,não,Cody Gakpo,PE,27,Holanda,Falta no jogo
Premier League,Liverpool FC,não,Federico Chiesa,PD,29,Itália,Falta no jogo
Premier League,Liverpool FC,não,Lewis Koumas,PE,21,País de Gales,Falta no jogo
Premier League,Liverpool FC,não,Rio Ngumoha,PE,18,Inglaterra,Falta no jogo
Premier League,Liverpool FC,não,Víctor Muñoz,PE,23,Espanha,Falta no jogo
Premier League,Liverpool FC,não,Alexander Isak,CA,27,Suécia,Falta no jogo
Premier League,Liverpool FC,não,Hugo Ekitike,CA,24,França,No jogo está no Eintracht Frankfurt: mover
Premier League,Liverpool FC,não,Jayden Danns,CA,20,Inglaterra,Falta no jogo
Premier League,Liverpool FC,não,Wellity Lucky,DEF,20,,Falta no jogo · só no FPL
Premier League,Manchester City FC,não,Géronimo Rulli,GOL,34,Argentina,No jogo está no Olympique de Marseille: mover
Premier League,Manchester City FC,não,Gianluigi Donnarumma,GOL,27,Itália,No jogo está no Paris Saint-Germain: mover
Premier League,Manchester City FC,não,Marcus Bettinelli,GOL,34,Inglaterra,Falta no jogo
Premier League,Manchester City FC,não,Abdukodir Khusanov,ZAG,22,Uzbekistan,Falta no jogo
Premier League,Manchester City FC,não,Joško Gvardiol,ZAG,24,Croácia,Falta no jogo
Premier League,Manchester City FC,não,Kaden Braithwaite,ZAG*,18,Inglaterra,Falta no jogo
Premier League,Manchester City FC,não,Marc Guéhi,ZAG,26,Inglaterra,Falta no jogo
Premier League,Manchester City FC,não,Rúben Dias,ZAG,29,Portugal,Já no jogo
Premier League,Manchester City FC,não,Vitor Reis,ZAG,20,Brasil,Falta no jogo
Premier League,Manchester City FC,não,Matheus Nunes,LD,28,Portugal,Falta no jogo
Premier League,Manchester City FC,não,Nico O'Reilly,LE,21,Inglaterra,Falta no jogo
Premier League,Manchester City FC,não,Rayan Aït Nouri,LE,25,Argélia,Falta no jogo
Premier League,Manchester City FC,não,Rico Lewis,LD,22,Inglaterra,Falta no jogo
Premier League,Manchester City FC,não,Ayyoub Bouaddi,MC,19,França,Falta no jogo
Premier League,Manchester City FC,não,Elliot Anderson,MC,24,Inglaterra,Falta no jogo
Premier League,Manchester City FC,não,Enzo Fernández,MC,25,Argentina,No jogo está no Chelsea FC: mover
Premier League,Manchester City FC,não,Floyd Samba,MC,17,França,Falta no jogo
Premier League,Manchester City FC,não,Mateo Kovačić,MC,32,Croácia,Falta no jogo
Premier League,Manchester City FC,não,Phil Foden,MEI,26,Inglaterra,Já no jogo
Premier League,Manchester City FC,não,Rayan Cherki,MEI,23,França,No jogo está no Olympique Lyonnais: mover
Premier League,Manchester City FC,não,Allan,PD,22,Brasil,Falta no jogo
Premier League,Manchester City FC,não,Antoine Semenyo,PD,26,Gana,Falta no jogo
Premier League,Manchester City FC,não,Iliman Ndiaye,PD,26,Senegal,Falta no jogo
Premier League,Manchester City FC,não,Jeremy Doku,PE,24,Bélgica,Falta no jogo
Premier League,Manchester City FC,não,Ryan McAidoo,PD,18,Inglaterra,Falta no jogo
Premier League,Manchester City FC,não,Erling Haaland,CA,26,Noruega,Já no jogo
Premier League,Manchester United FC,não,Dermot Mee,GOL,24,Irlanda do Norte,Falta no jogo · fora do FPL (conferir)
Premier League,Manchester United FC,não,Karl Darlow,GOL,36,País de Gales,Falta no jogo
Premier League,Manchester United FC,não,Senne Lammens,GOL,24,Bélgica,Falta no jogo
Premier League,Manchester United FC,não,Tom Heaton,GOL,40,Inglaterra,Falta no jogo
Premier League,Manchester United FC,não,Ayden Heaven,ZAG,20,Inglaterra,Falta no jogo
Premier League,Manchester United FC,não,Harry Maguire,ZAG,33,Inglaterra,Falta no jogo
Premier League,Manchester United FC,não,Leny Yoro,ZAG,21,França,Falta no jogo
Premier League,Manchester United FC,não,Lisandro Martínez,ZAG,28,Argentina,Já no jogo
Premier League,Manchester United FC,não,Matthijs de Ligt,ZAG,27,Holanda,Falta no jogo
Premier League,Manchester United FC,não,Diogo Dalot,LD,27,Portugal,Falta no jogo
Premier League,Manchester United FC,não,Harry Amass,LE,19,Inglaterra,Falta no jogo
Premier League,Manchester United FC,não,Luke Shaw,LE,31,Inglaterra,Falta no jogo
Premier League,Manchester United FC,não,Noussair Mazraoui,LD,29,Marrocos,Falta no jogo
Premier League,Manchester United FC,não,Carlos Baleba,VOL,22,Camarões,Falta no jogo
Premier League,Manchester United FC,não,Manuel Ugarte,VOL,25,Uruguai,Falta no jogo
Premier League,Manchester United FC,não,Andrey Santos,MC,22,Brasil,Falta no jogo
Premier League,Manchester United FC,não,Kobbie Mainoo,MC,21,Inglaterra,Já no jogo
Premier League,Manchester United FC,não,Tyler Fletcher,MC,19,Inglaterra,Falta no jogo
Premier League,Manchester United FC,não,Youri Tielemans,MC,29,Bélgica,Falta no jogo
Premier League,Manchester United FC,não,Bruno Fernandes,MEI,32,Portugal,Já no jogo
Premier League,Manchester United FC,não,Mason Mount,MEI,27,Inglaterra,Falta no jogo
Premier League,Manchester United FC,não,Amad Diallo,PD,24,Costa do Marfim,Falta no jogo
Premier League,Manchester United FC,não,Bryan Mbeumo,PD,27,Camarões,Falta no jogo
Premier League,Manchester United FC,não,Marcus Rashford,PE,29,Inglaterra,Falta no jogo
Premier League,Manchester United FC,não,Patrick Dorgu,PE,22,Dinamarca,Falta no jogo
Premier League,Manchester United FC,não,Shea Lacey,PD,19,Inglaterra,Falta no jogo
Premier League,Manchester United FC,não,Benjamin Šeško,CA,23,Eslovênia,No jogo está no RB Leipzig: mover
Premier League,Manchester United FC,não,Joshua Zirkzee,CA,25,Holanda,Falta no jogo
Premier League,Manchester United FC,não,Matheus Cunha,CA,27,Brasil,Falta no jogo
Premier League,Manchester United FC,não,Bendito Mantato,MEI,conferir,,Falta no jogo · só no FPL
Premier League,Newcastle United FC,sim,Ewen Jaouen,GOL*,21,França,Falta no jogo
Premier League,Newcastle United FC,sim,Lukáš Horníček,GOL,24,Tchéquia,Falta no jogo
Premier League,Newcastle United FC,sim,Mark Gillespie,GOL,34,Inglaterra,Falta no jogo
Premier League,Newcastle United FC,sim,Nick Pope,GOL,34,Inglaterra,Falta no jogo
Premier League,Newcastle United FC,sim,Dan Burn,ZAG,34,Inglaterra,Falta no jogo
Premier League,Newcastle United FC,sim,Fabian Schär,ZAG,35,Suíça,Falta no jogo
Premier League,Newcastle United FC,sim,Malick Thiaw,ZAG,25,Alemanha,Falta no jogo
Premier League,Newcastle United FC,sim,Sven Botman,ZAG,26,Holanda,Falta no jogo
Premier League,Newcastle United FC,sim,Amar Dedić,LD,24,Áustria,Falta no jogo
Premier League,Newcastle United FC,sim,Lewis Hall,LE,22,Inglaterra,Falta no jogo
Premier League,Newcastle United FC,sim,Valentino Livramento,LD,24,Inglaterra,Falta no jogo
Premier League,Newcastle United FC,sim,Aladji Bamba,VOL,20,França,Falta no jogo
Premier League,Newcastle United FC,sim,Nico Gonzalez,VOL,24,Espanha,Falta no jogo
Premier League,Newcastle United FC,sim,Jacob Ramsey,MC,25,Inglaterra,Falta no jogo
Premier League,Newcastle United FC,sim,Joe Willock,MC,27,Inglaterra,Falta no jogo
Premier League,Newcastle United FC,sim,Joelinton,MC,30,Brasil,Falta no jogo
Premier League,Newcastle United FC,sim,Lewis Miley,MC,20,Inglaterra,Falta no jogo
Premier League,Newcastle United FC,sim,Sean Steur,MC,18,Holanda,Falta no jogo
Premier League,Newcastle United FC,sim,Anthony Elanga,PD,24,Suécia,Falta no jogo
Premier League,Newcastle United FC,sim,Bazoumana Touré,PE,20,Costa do Marfim,Falta no jogo
Premier League,Newcastle United FC,sim,Harvey Barnes,PE,29,Inglaterra,Falta no jogo
Premier League,Newcastle United FC,sim,Jacob Murphy,PD,31,Inglaterra,Falta no jogo
Premier League,Newcastle United FC,sim,Matias Fernandez-Pardo,CA,21,Bélgica,Falta no jogo
Premier League,Newcastle United FC,sim,William Osula,CA,23,Dinamarca,Falta no jogo
Premier League,Newcastle United FC,sim,Yoane Wissa,CA,30,Congo DR,Falta no jogo
Premier League,Newcastle United FC,sim,Mason Miley,MEI,18,,Falta no jogo · só no FPL
Premier League,Newcastle United FC,sim,Miodrag Pivas,DEF,21,,Falta no jogo · só no FPL
Premier League,Newcastle United FC,sim,Vakhtang Salia,ATA,19,,Falta no jogo · só no FPL
Premier League,Newcastle United FC,sim,Michael Mills,MEI,17,,Falta no jogo · só no FPL
Premier League,Newcastle United FC,sim,Kyran Thompson,MEI,17,,Falta no jogo · só no FPL
Premier League,Nottingham Forest FC,sim,John,GOL,30,Brasil,Falta no jogo
Premier League,Nottingham Forest FC,sim,Matz Sels,GOL,34,Bélgica,Falta no jogo
Premier League,Nottingham Forest FC,sim,Steven Benda,GOL,28,Alemanha,Falta no jogo
Premier League,Nottingham Forest FC,sim,Jair Paula,ZAG,21,Brasil,Falta no jogo
Premier League,Nottingham Forest FC,sim,Murillo,ZAG,24,Brasil,Falta no jogo
Premier League,Nottingham Forest FC,sim,Nikola Milenković,ZAG,29,Sérvia,Falta no jogo
Premier League,Nottingham Forest FC,sim,Ousmane Diomande,ZAG,23,Costa do Marfim,Falta no jogo
Premier League,Nottingham Forest FC,sim,Daniel Muñoz,LD,30,Colômbia,Falta no jogo
Premier League,Nottingham Forest FC,sim,Luca Netz,LE,23,Alemanha,Falta no jogo
Premier League,Nottingham Forest FC,sim,Neco Williams,LE,25,País de Gales,Falta no jogo
Premier League,Nottingham Forest FC,sim,Nicolò Savona,LD,23,Itália,Falta no jogo
Premier League,Nottingham Forest FC,sim,Ola Aina,LD,30,Nigéria,Falta no jogo
Premier League,Nottingham Forest FC,sim,Ibrahim Sangaré,VOL,29,Costa do Marfim,Falta no jogo
Premier League,Nottingham Forest FC,sim,Nicolás Domínguez,MC,28,Argentina,Falta no jogo
Premier League,Nottingham Forest FC,sim,Ryan Yates,MC,29,Inglaterra,Falta no jogo
Premier League,Nottingham Forest FC,sim,Xaver Schlager,MC,29,Áustria,Falta no jogo
Premier League,Nottingham Forest FC,sim,James McAtee,MEI,24,Inglaterra,Falta no jogo
Premier League,Nottingham Forest FC,sim,Morgan Gibbs-White,MEI,26,Inglaterra,Falta no jogo
Premier League,Nottingham Forest FC,sim,Callum Hudson-Odoi,PE,26,Inglaterra,Falta no jogo
Premier League,Nottingham Forest FC,sim,Dan Ndoye,PD,26,Suíça,Falta no jogo
Premier League,Nottingham Forest FC,sim,Arnaud Kalimuendo,CA,24,França,Falta no jogo
Premier League,Nottingham Forest FC,sim,Chris Wood,CA,35,New Zealand,Falta no jogo
Premier League,Nottingham Forest FC,sim,Igor Jesus,CA,25,Brasil,Falta no jogo
Premier League,Nottingham Forest FC,sim,Liam Delap,CA,23,Inglaterra,Falta no jogo
Premier League,Nottingham Forest FC,sim,Omar Richards,DEF,28,,Falta no jogo · só no FPL
Premier League,Sunderland AFC,sim,Melker Ellborg,GOL,23,Suécia,Falta no jogo
Premier League,Sunderland AFC,sim,Robin Roefs,GOL,23,Holanda,Falta no jogo
Premier League,Sunderland AFC,sim,Simon Moore,GOL,36,Inglaterra,Falta no jogo · fora do FPL (conferir)
Premier League,Sunderland AFC,sim,Aji Alese,ZAG*,25,Inglaterra,Falta no jogo · fora do FPL (conferir)
Premier League,Sunderland AFC,sim,Daniel Ballard,ZAG,27,Irlanda do Norte,Falta no jogo
Premier League,Sunderland AFC,sim,Kevin Danso,ZAG,28,Áustria,Falta no jogo
Premier League,Sunderland AFC,sim,Luke O'Nien,ZAG,32,Inglaterra,Falta no jogo
Premier League,Sunderland AFC,sim,Omar Alderete,ZAG,30,Paraguai,Falta no jogo
Premier League,Sunderland AFC,sim,Dayann Methalie,LE,20,França,Falta no jogo
Premier League,Sunderland AFC,sim,Nordi Mukiele,LD,29,França,Falta no jogo
Premier League,Sunderland AFC,sim,Reinildo,LE,32,Mozambique,Falta no jogo
Premier League,Sunderland AFC,sim,Thomas Meunier,LD,35,Bélgica,Falta no jogo
Premier League,Sunderland AFC,sim,Trai Hume,LD,24,Irlanda do Norte,Falta no jogo
Premier League,Sunderland AFC,sim,Granit Xhaka,VOL,34,Suíça,No jogo está no Bayer 04 Leverkusen: mover
Premier League,Sunderland AFC,sim,Alan Browne,MC*,31,Irlanda,Falta no jogo · fora do FPL (conferir)
Premier League,Sunderland AFC,sim,Ben Kindon,MC*,19,Inglaterra,Falta no jogo · fora do FPL (conferir)
Premier League,Sunderland AFC,sim,Enzo Le Fée,MC,26,França,Falta no jogo
Premier League,Sunderland AFC,sim,Habib Diarra,MC,22,Senegal,Falta no jogo
Premier League,Sunderland AFC,sim,Jules Ahoka,MC*,21,DR Congo,Falta no jogo
Premier League,Sunderland AFC,sim,Noah Sadiki,MC,22,Congo DR,Falta no jogo
Premier League,Sunderland AFC,sim,Chris Rigg,MEI,19,Inglaterra,Falta no jogo
Premier League,Sunderland AFC,sim,Abdoullah Ba,PD,23,França,Falta no jogo · fora do FPL (conferir)
Premier League,Sunderland AFC,sim,Chemsdine Talbi,PD,21,Marrocos,Falta no jogo
Premier League,Sunderland AFC,sim,Jocelin Bi,PD,21,Costa do Marfim,Falta no jogo
Premier League,Sunderland AFC,sim,Malick Fofana,PE,21,Bélgica,Falta no jogo
Premier League,Sunderland AFC,sim,Nilson Angulo,PE,23,Equador,Falta no jogo
Premier League,Sunderland AFC,sim,Romaine Mundle,PE,23,Inglaterra,Falta no jogo
Premier League,Sunderland AFC,sim,Timur Tuterov,PE,21,Ucrânia,Falta no jogo
Premier League,Sunderland AFC,sim,Brian Brobbey,CA,24,Holanda,Falta no jogo
Premier League,Sunderland AFC,sim,Wilson Isidor,CA,26,Haiti,Falta no jogo
Premier League,Sunderland AFC,sim,Juan Angulo,ATA,18,,Falta no jogo · só no FPL
Premier League,Tottenham Hotspur FC,não,Antonín Kinský,GOL,23,Tchéquia,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Brandon Austin,GOL,27,Inglaterra,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Martin Dúbravka,GOL,37,Eslováquia,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Ben Davies,ZAG,33,País de Gales,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Jan Paul van Hecke,ZAG,26,Holanda,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Marcos Senesi,ZAG,29,Argentina,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Mickey van de Ven,ZAG,25,Holanda,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Tosin Adarabioyo,ZAG,29,Inglaterra,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Andrew Robertson,LE,32,Escócia,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Destiny Udogie,LE,24,Itália,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Pedro Porro,LD,27,Espanha,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Archie Gray,VOL,20,Inglaterra,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Rodrigo Bentancur,VOL,29,Uruguai,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Sandro Tonali,VOL,26,Itália,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Conor Gallagher,MC,26,Inglaterra,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Lucas Bergvall,MC,20,Suécia,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Mateus Fernandes,MC,22,Portugal,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Dejan Kulusevski,MEI,26,Suécia,Falta no jogo
Premier League,Tottenham Hotspur FC,não,James Maddison,MEI,30,Inglaterra,Já no jogo
Premier League,Tottenham Hotspur FC,não,Luca Williams-Barnett,MEI,18,Inglaterra,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Xavi Simons,MEI,23,Holanda,No jogo está no RB Leipzig: mover
Premier League,Tottenham Hotspur FC,não,Mohammed Kudus,PD,26,Gana,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Mykhailo Mudryk,PE,25,Ucrânia,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Wilson Odobert,PE,22,França,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Dominic Solanke,CA,29,Inglaterra,Já no jogo
Premier League,Tottenham Hotspur FC,não,Mathys Tel,CA,21,França,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Omar Marmoush,CA,27,Egito,Falta no jogo
Premier League,Tottenham Hotspur FC,não,Richarlison,CA,29,Brasil,Falta no jogo · fora do FPL (conferir)
Premier League,Tottenham Hotspur FC,não,Sávio,CA*,22,Brasil,No jogo está no Manchester City FC: mover
Premier League,Tottenham Hotspur FC,não,Jun'ai Byfield,DEF,conferir,,Falta no jogo · só no FPL
Premier League,Tottenham Hotspur FC,não,James Rowswell,DEF,conferir,,Falta no jogo · só no FPL
Premier League,Tottenham Hotspur FC,não,Callum Olusesi,MEI,19,,Falta no jogo · só no FPL
Premier League,Tottenham Hotspur FC,não,Luca Gunter,GOL,21,,Falta no jogo · só no FPL
La Liga,Deportivo Alavés,sim,Adrian Rodriguez,GOL,26,Argentina,Falta no jogo
La Liga,Deportivo Alavés,sim,Sivera,GOL,30,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Facundo Garcés,ZAG,27,Malaysia,Falta no jogo
La Liga,Deportivo Alavés,sim,Nicolas Valentini,ZAG,25,Argentina,Falta no jogo
La Liga,Deportivo Alavés,sim,Ville Koski,ZAG,24,Finlândia,Falta no jogo
La Liga,Deportivo Alavés,sim,Xanet Oláiz,ZAG*,21,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Yusi,ZAG*,21,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Hugo Novoa,LD,23,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Jonny Otto,LD,32,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Nahuel Tenaglia,LD,30,Argentina,Falta no jogo
La Liga,Deportivo Alavés,sim,Antonio Blanco,VOL,26,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Carlos Benavidez,VOL,28,Uruguai,Falta no jogo
La Liga,Deportivo Alavés,sim,Aleñà,MC,28,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Ander Guevara,MC,29,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Mikel Rodríguez,MC,24,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Pablo Ibáñez Tébar,MC,28,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Selu Diallo,MC*,23,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Denís Suárez,MEI,32,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Abde Rebbach,PE,28,Argélia,Falta no jogo
La Liga,Deportivo Alavés,sim,Ángel Pérez,PD,24,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Miguel Rodríguez,PD,23,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Aitor Mañas,CA,23,Espanha,Falta no jogo
La Liga,Deportivo Alavés,sim,Lucas Boyé,CA,30,Argentina,Falta no jogo
La Liga,Deportivo Alavés,sim,Mariano Díaz,CA,33,Dominican Republic,Falta no jogo
La Liga,Deportivo Alavés,sim,Toni Martínez,CA,29,Espanha,Falta no jogo
La Liga,Athletic Club,não,Álex Padilla,GOL,23,Espanha,Falta no jogo
La Liga,Athletic Club,não,Unai Simón,GOL,29,Espanha,Já no jogo
La Liga,Athletic Club,não,Aitor Paredes Casamichana,ZAG,26,Espanha,Falta no jogo
La Liga,Athletic Club,não,Aymeric Laporte,ZAG,32,Espanha,Falta no jogo
La Liga,Athletic Club,não,Daniel Vivian,ZAG,27,Espanha,Falta no jogo
La Liga,Athletic Club,não,Johaneko Louis-Jean,ZAG*,22,França,Falta no jogo
La Liga,Athletic Club,não,Unai Egiluz,ZAG,24,Espanha,Falta no jogo
La Liga,Athletic Club,não,Yeray Álvarez,ZAG,31,Espanha,Falta no jogo
La Liga,Athletic Club,não,Hugo Rincón,LD,23,Espanha,Falta no jogo
La Liga,Athletic Club,não,Jesús Areso,LD,27,Espanha,Falta no jogo
La Liga,Athletic Club,não,Yuri Berchiche,LE,36,Espanha,Falta no jogo
La Liga,Athletic Club,não,Alejandro Rego,MC,23,Espanha,Falta no jogo
La Liga,Athletic Club,não,Beñat Gerenabarrena,MC*,23,Espanha,Falta no jogo
La Liga,Athletic Club,não,Benat Prados,MC,25,Espanha,Falta no jogo
La Liga,Athletic Club,não,Mikel Jauregizar,MC,23,Espanha,Falta no jogo
La Liga,Athletic Club,não,Ruiz de Galarreta,MC,33,Espanha,Falta no jogo
La Liga,Athletic Club,não,Oihan Sancet,MEI,26,Espanha,Já no jogo
La Liga,Athletic Club,não,Peio Canales,MEI,21,Espanha,Falta no jogo
La Liga,Athletic Club,não,Álex Berenguer,PE,31,Espanha,Falta no jogo
La Liga,Athletic Club,não,Álvaro Djaló,PE,27,Espanha,Falta no jogo
La Liga,Athletic Club,não,Iñaki Williams,PD,32,Gana,Já no jogo
La Liga,Athletic Club,não,Nico Serrano,PE,23,Espanha,Falta no jogo
La Liga,Athletic Club,não,Nico Williams,PE,24,Espanha,Já no jogo
La Liga,Athletic Club,não,Roberto Navarro,PD,24,Espanha,Falta no jogo
La Liga,Athletic Club,não,Gorka Guruzeta,CA,30,Espanha,Falta no jogo
La Liga,Athletic Club,não,Sannadi,CA,25,Espanha,Falta no jogo
La Liga,Atlético de Madrid,não,Jan Oblak,GOL,33,Eslovênia,Já no jogo
La Liga,Atlético de Madrid,não,Juan Musso,GOL,32,Argentina,Falta no jogo
La Liga,Atlético de Madrid,não,Salvi Esquivel,GOL,21,Espanha,Falta no jogo
La Liga,Atlético de Madrid,não,Christian Romero,ZAG,28,Argentina,No jogo está no Tottenham Hotspur FC: mover
La Liga,Atlético de Madrid,não,Daniel Martínez,ZAG,22,Espanha,Falta no jogo
La Liga,Atlético de Madrid,não,Dávid Hancko,ZAG,29,Eslováquia,Falta no jogo
La Liga,Atlético de Madrid,não,Jorge Domínguez,ZAG*,17,Espanha,Falta no jogo
La Liga,Atlético de Madrid,não,Marc Pubill,ZAG,23,Espanha,Falta no jogo
La Liga,Atlético de Madrid,não,Robin Le Normand,ZAG,30,França,Falta no jogo
La Liga,Atlético de Madrid,não,Alejandro Grimaldo,LE,31,Espanha,Falta no jogo
La Liga,Atlético de Madrid,não,Marcos Llorente,LD,31,Espanha,Falta no jogo
La Liga,Atlético de Madrid,não,Morten Hjulmand,VOL,27,Dinamarca,Falta no jogo
La Liga,Atlético de Madrid,não,Johnny,MC,25,Estados Unidos,Falta no jogo
La Liga,Atlético de Madrid,não,Koke,MC,34,Espanha,Falta no jogo
La Liga,Atlético de Madrid,não,Obed Vargas,MC,21,Estados Unidos,Falta no jogo
La Liga,Atlético de Madrid,não,Pablo Barrios,MC,23,Espanha,Falta no jogo
La Liga,Atlético de Madrid,não,Rodrigo Mendoza,MC,21,Espanha,Falta no jogo
La Liga,Atlético de Madrid,não,Kang-in Lee,MEI,25,Coreia do Sul,Falta no jogo
La Liga,Atlético de Madrid,não,Ademola Lookman,PE,29,Inglaterra,No jogo está no Atalanta BC: mover
La Liga,Atlético de Madrid,não,Alejandro Baena,PE,25,Espanha,No jogo está no Villarreal CF: mover
La Liga,Atlético de Madrid,não,Arnau Ortiz,PE,25,Espanha,Falta no jogo
La Liga,Atlético de Madrid,não,Giuliano Simeone,PD,24,Argentina,Falta no jogo
La Liga,Atlético de Madrid,não,Alexander Sørloth,CA,31,Noruega,Falta no jogo
La Liga,Atlético de Madrid,não,Jonathan David,CA,26,Canadá,No jogo está no LOSC Lille: mover
La Liga,Atlético de Madrid,não,Julián Álvarez,CA,26,Argentina,Já no jogo
La Liga,FC Barcelona,não,Dominik Livaković,GOL,31,Croácia,Falta no jogo
La Liga,FC Barcelona,não,Joan García,GOL,25,Espanha,Falta no jogo
La Liga,FC Barcelona,não,Wojciech Szczęsny,GOL,36,Polônia,Falta no jogo
La Liga,FC Barcelona,não,Andreas Christensen,ZAG,30,Dinamarca,Falta no jogo
La Liga,FC Barcelona,não,Eric García,ZAG,25,Espanha,Falta no jogo
La Liga,FC Barcelona,não,Gerard Martín,ZAG,24,Espanha,Falta no jogo
La Liga,FC Barcelona,não,Pau Cubarsí,ZAG,19,Espanha,Já no jogo
La Liga,FC Barcelona,não,Álex Balde,LE,23,Espanha,Falta no jogo
La Liga,FC Barcelona,não,João Cancelo,LD,32,Portugal,Falta no jogo
La Liga,FC Barcelona,não,Jules Koundé,LD,28,França,Falta no jogo
La Liga,FC Barcelona,não,Xavi Espart,LD,19,Espanha,Falta no jogo
La Liga,FC Barcelona,não,Marc Bernal,VOL,19,Espanha,Falta no jogo
La Liga,FC Barcelona,não,Rodri,VOL,30,Espanha,No jogo está no Manchester City FC: mover
La Liga,FC Barcelona,não,Brian Fariñas,MC*,20,Espanha,Falta no jogo
La Liga,FC Barcelona,não,Frenkie de Jong,MC,29,Holanda,Falta no jogo
La Liga,FC Barcelona,não,Pablo Gavira,MC*,22,Espanha,Já no jogo
La Liga,FC Barcelona,não,Pedri,MC,24,Espanha,Já no jogo
La Liga,FC Barcelona,não,Dani Olmo,MEI,28,Espanha,Falta no jogo
La Liga,FC Barcelona,não,Fermín López,MEI,23,Espanha,Falta no jogo
La Liga,FC Barcelona,não,Anthony Gordon,PE,25,Inglaterra,Falta no jogo
La Liga,FC Barcelona,não,Karim Adeyemi,PD,24,Alemanha,Falta no jogo
La Liga,FC Barcelona,não,Lamine Yamal,PD,19,Espanha,Já no jogo
La Liga,FC Barcelona,não,Raphinha,PE,30,Brasil,Já no jogo
La Liga,FC Barcelona,não,Roony Bardghji,PD,21,Suécia,Falta no jogo
La Liga,FC Barcelona,não,Gabriel Jesus,CA,29,Brasil,Falta no jogo
La Liga,FC Barcelona,não,Hamza Abdelkarim,CA,18,Egito,Falta no jogo
La Liga,FC Barcelona,não,Jesse Bisiwu,CA*,18,Bélgica,Falta no jogo
La Liga,RC Celta de Vigo,sim,Altay Bayındır,GOL,28,Turquia,Falta no jogo
La Liga,RC Celta de Vigo,sim,Ionuț Radu,GOL,29,Romênia,Falta no jogo
La Liga,RC Celta de Vigo,sim,Iván Villar,GOL,29,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Abdoulaye Fayé,ZAG*,conferir,Senegal,Falta no jogo
La Liga,RC Celta de Vigo,sim,Carl Starfelt,ZAG,31,Suécia,Falta no jogo
La Liga,RC Celta de Vigo,sim,Javi Rodríguez,ZAG*,23,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Marcos Alonso,ZAG,36,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Sebastían Cáceres,ZAG,27,Uruguai,Falta no jogo
La Liga,RC Celta de Vigo,sim,Yoel Lago,ZAG,22,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Álvaro Núñez,LD,26,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Javi Rueda,LD,24,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Javier Galán,LE,32,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Sergio Carreira,LD,26,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Aleix Febas,MC,30,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Hugo Burcio,MC,20,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Ilaix Moriba,MC,23,Guiné,Falta no jogo
La Liga,RC Celta de Vigo,sim,Miguel Román,MC,24,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Couhaib Driouech,PE,24,Marrocos,Falta no jogo
La Liga,RC Celta de Vigo,sim,Ferran Jutglà,PD,27,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Hugo Alvarez,PE,23,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Hugo Gonzalez,PD,23,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Jones El-Abdellaoui,PD,20,Noruega,Falta no jogo
La Liga,RC Celta de Vigo,sim,Williot Swedberg,PE,22,Suécia,Falta no jogo
La Liga,RC Celta de Vigo,sim,Borja Iglesias,CA,33,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Iago Aspas,CA,39,Espanha,Falta no jogo
La Liga,RC Celta de Vigo,sim,Pablo Duran,CA,25,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Álvaro Fernández,GOL,28,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,German Parreno,GOL*,33,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Leo Román,GOL,26,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Arnau Comas,ZAG,26,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Dani Barcia,ZAG*,23,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Ede Bright,ZAG,19,Polônia,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Giacomo Quagliata,ZAG*,26,Itália,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,José Giménez,ZAG,31,Uruguai,No jogo está no Atlético de Madrid: mover
La Liga,RC Deportivo La Coruña,sim,Lucas Noubi,ZAG,21,Bélgica,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Miguel Loureiro,ZAG*,30,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Ximo Navarro,ZAG*,36,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Adrià Altimira,LD,25,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Angeliño,LE,29,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Marc Casado,VOL,23,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Diego Villares,MC*,30,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Lorenzo Amatucci,MC*,22,Itália,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Mario Soriano,MC*,24,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Noé Carrillo,MC*,20,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Riki Rodríguez,MC*,29,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Jonathan Asp-Jensen,MEI,20,Dinamarca,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Adama Traoré,PD,30,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,David Mella,CA*,21,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Luismi Cruz,CA*,25,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Nsongo Tonfack,CA*,22,Camarões,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Peke,CA*,24,Espanha,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Pierre-Emerick Aubameyang,CA,37,Gabon,Falta no jogo
La Liga,RC Deportivo La Coruña,sim,Zakaria Eddahchouri,CA*,26,Holanda,Falta no jogo
La Liga,Elche CF,sim,Alejandro Iturbe,GOL,23,Espanha,Falta no jogo
La Liga,Elche CF,sim,Matías Dituro,GOL,39,Argentina,Falta no jogo
La Liga,Elche CF,sim,Bambo Diaby,ZAG,29,Espanha,Falta no jogo
La Liga,Elche CF,sim,Kevin Lomónaco,ZAG,24,Argentina,Falta no jogo
La Liga,Elche CF,sim,Matia Barzic,ZAG*,22,Croácia,Falta no jogo
La Liga,Elche CF,sim,Pedro Bigas,ZAG,36,Espanha,Falta no jogo
La Liga,Elche CF,sim,Víctor Chust,ZAG,26,Espanha,Falta no jogo
La Liga,Elche CF,sim,Buba,LD,19,Espanha,Falta no jogo
La Liga,Elche CF,sim,Roy Revivo,LE,23,Israel,Falta no jogo
La Liga,Elche CF,sim,Ruben Sanchez,LD,25,Espanha,Falta no jogo
La Liga,Elche CF,sim,Federico Redondo,VOL,23,Argentina,Falta no jogo
La Liga,Elche CF,sim,Marc Aguado,VOL,26,Espanha,Falta no jogo
La Liga,Elche CF,sim,Gonzalo Villar,MC,28,Espanha,Falta no jogo
La Liga,Elche CF,sim,Javi Morcillo,MC,20,Espanha,Falta no jogo
La Liga,Elche CF,sim,Martim Neto,MC,23,Portugal,Falta no jogo
La Liga,Elche CF,sim,Facundo Buonanotte,MEI,22,Argentina,Falta no jogo
La Liga,Elche CF,sim,Thomas Lemar,MEI,31,Guadeloupe,Falta no jogo
La Liga,Elche CF,sim,Germán Valera,PE,24,Espanha,Falta no jogo
La Liga,Elche CF,sim,Grady Diangana,PD,28,DR Congo,Falta no jogo
La Liga,Elche CF,sim,Josán Fernández,PD,37,Espanha,Falta no jogo
La Liga,Elche CF,sim,Lucas Cepeda,PE,24,Chile,Falta no jogo
La Liga,Elche CF,sim,Tete Morente,PE,30,Espanha,Falta no jogo
La Liga,Elche CF,sim,Yago Santiago,PE,23,Espanha,Falta no jogo
La Liga,Elche CF,sim,Abiel Osorio,CA,24,Argentina,Falta no jogo
La Liga,Elche CF,sim,Adam,CA,21,Espanha,Falta no jogo
La Liga,Elche CF,sim,Ali Houary,CA,21,Espanha,Falta no jogo
La Liga,Elche CF,sim,Ezequiel Ponce,CA,29,Argentina,Falta no jogo
La Liga,Elche CF,sim,Fernando Niño,CA*,26,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Ángel Fortuño Viñas,GOL,25,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Marko Dmitrović,GOL,34,Sérvia,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Clemens Riedel,ZAG,23,Alemanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Leandro Cabrera,ZAG,35,Uruguai,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Unai Núñez,ZAG,29,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Vanja Drkušič,ZAG,27,Eslovênia,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Andoni Gorosabel,LD,30,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Omar El Hilali,LD,23,Marrocos,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Quilindschy Hartman,LE,25,Holanda,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Roger Hinojo,LE,21,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Moscardo,VOL,21,Brasil,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Urko González,VOL,25,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Álex Calatrava,MC*,26,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Edu Expósito,MC,30,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Pol Lozano,MC,27,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Rafael Bauzà,MC*,21,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Javi Puado,PE,28,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Jofre Carreras Pagès,PD,25,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Pere Milla,PE,34,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Tyrhys Dolan,PD,25,Inglaterra,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Alejandro Santiago,CA*,19,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Bryan Zaragoza,CA*,25,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Kike García,CA,37,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Marcos Fernández,CA,23,Espanha,Falta no jogo
La Liga,RCD Espanyol de Barcelona,sim,Roberto Fernández,CA,24,Espanha,Falta no jogo
La Liga,Getafe CF,sim,David Soria,GOL,33,Espanha,Falta no jogo
La Liga,Getafe CF,sim,Jiří Letáček,GOL,27,Tchéquia,Falta no jogo
La Liga,Getafe CF,sim,Abdelkabir Abqar,ZAG,27,Marrocos,Falta no jogo
La Liga,Getafe CF,sim,Dakonam Djené,ZAG,35,Togo,Falta no jogo
La Liga,Getafe CF,sim,Saba Sazonov,ZAG,24,Georgia,Falta no jogo
La Liga,Getafe CF,sim,Sebastián Boselli,ZAG,23,Uruguai,Falta no jogo
La Liga,Getafe CF,sim,Valou,ZAG,21,Costa do Marfim,Falta no jogo
La Liga,Getafe CF,sim,Zaid Romero,ZAG,27,Argentina,Falta no jogo
La Liga,Getafe CF,sim,Andrés Garcia,LD,23,Espanha,Falta no jogo
La Liga,Getafe CF,sim,Dani Carvajal,LD,34,Espanha,Falta no jogo
La Liga,Getafe CF,sim,Davinchi,LE,19,Espanha,Falta no jogo
La Liga,Getafe CF,sim,Femenía Far,LD,35,Espanha,Falta no jogo
La Liga,Getafe CF,sim,Johan Mojica,LE,34,Colômbia,Falta no jogo
La Liga,Getafe CF,sim,Mario Martin,VOL,22,Espanha,Falta no jogo
La Liga,Getafe CF,sim,Nemanja Gudelj,VOL,35,Sérvia,Falta no jogo
La Liga,Getafe CF,sim,Orel Mangala,VOL,28,Bélgica,Falta no jogo
La Liga,Getafe CF,sim,Francho Serrano,MC*,25,Espanha,Falta no jogo
La Liga,Getafe CF,sim,RamónTerrats Espacio,MC*,26,Espanha,Falta no jogo
La Liga,Getafe CF,sim,Alberto Risco,MEI,21,Espanha,Falta no jogo
La Liga,Getafe CF,sim,Juanmi,PE,33,Espanha,Falta no jogo
La Liga,Getafe CF,sim,Borja Mayoral,CA,29,Espanha,Falta no jogo
La Liga,Getafe CF,sim,Chrisantus,CA*,23,Nigéria,Falta no jogo
La Liga,Getafe CF,sim,Enes Ünal,CA,29,Turquia,Falta no jogo
La Liga,Getafe CF,sim,Ivan Azón,CA,24,Espanha,Falta no jogo
La Liga,Getafe CF,sim,Martin Satriano,CA,25,Uruguai,Falta no jogo
La Liga,Levante UD,sim,Maty Ryan,GOL,34,Austrália,Falta no jogo
La Liga,Levante UD,sim,Pablo Cuñat,GOL,24,Espanha,Falta no jogo
La Liga,Levante UD,sim,Adrián de la Fuente,ZAG,27,Espanha,Falta no jogo
La Liga,Levante UD,sim,Aïssa Mandi,ZAG,35,Argélia,Falta no jogo
La Liga,Levante UD,sim,Axel Tape,ZAG,19,França,Falta no jogo
La Liga,Levante UD,sim,Ifeanyi Ndukwe,ZAG,18,Áustria,Falta no jogo
La Liga,Levante UD,sim,Jorge Cabello,ZAG,22,Espanha,Falta no jogo
La Liga,Levante UD,sim,Marc Santos,ZAG*,16,Espanha,Falta no jogo
La Liga,Levante UD,sim,Jeremy Toljan,LD,32,Alemanha,Falta no jogo
La Liga,Levante UD,sim,Manuel Sánchez,LE,26,Espanha,Falta no jogo
La Liga,Levante UD,sim,Nacho Pérez,LD,18,Espanha,Falta no jogo
La Liga,Levante UD,sim,Oriol Rey,VOL,28,Espanha,Falta no jogo
La Liga,Levante UD,sim,Dani Requena,MC,22,Espanha,Falta no jogo
La Liga,Levante UD,sim,Enzo Bardeli,MC*,25,França,Falta no jogo
La Liga,Levante UD,sim,Hugo Sotelo,MC,23,Espanha,Falta no jogo
La Liga,Levante UD,sim,Jon Olasagasti,MC,26,Espanha,Falta no jogo
La Liga,Levante UD,sim,Paco Cortés,PE,19,Espanha,Falta no jogo
La Liga,Levante UD,sim,Roger Brugué,PE,30,Espanha,Falta no jogo
La Liga,Levante UD,sim,Thiago Fernandez,PE,22,Argentina,Falta no jogo
La Liga,Levante UD,sim,Iván Romero,CA,25,Espanha,Falta no jogo
La Liga,Levante UD,sim,Karl Etta Eyong,CA,23,Camarões,Falta no jogo
La Liga,Levante UD,sim,Petar Ratkov,CA,23,Sérvia,Falta no jogo
La Liga,Levante UD,sim,Víctor García,CA*,29,Espanha,Falta no jogo
La Liga,Levante UD,sim,Yanis Musuayi,CA*,19,Bélgica,Falta no jogo
La Liga,Málaga CF,sim,Alfonso Herrero,GOL*,32,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Lopez Nogueras,GOL*,22,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Alex Pastor Carayol,ZAG*,27,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Ángel Recio,ZAG*,23,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Diego Murillo,ZAG*,25,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Einar Galilea,ZAG*,32,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Fernando Calero,ZAG,31,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Juan Berrocal,ZAG,27,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Puga,ZAG*,26,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Rafa Garrido,ZAG*,22,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Adam Aznou,LE,20,Marrocos,Falta no jogo
La Liga,Málaga CF,sim,José Salinas,LE,26,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Jens Cajuste,VOL,27,Suécia,Falta no jogo
La Liga,Málaga CF,sim,Aarón Ochoa,MC*,19,Irlanda,Falta no jogo
La Liga,Málaga CF,sim,Adri López,MC*,21,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Carlos Dotor,MC*,25,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Dani Lorenzo,MC*,23,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Izan Merino,MC*,20,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Pablo Martínez,MC,28,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Rafa Rodriguez,MC*,23,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Ramón Enríquez Rodríguez,MC*,25,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Juan Cruz,PE,26,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Adrián Niño,CA,22,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Chupete,CA*,22,Espanha,Falta no jogo
La Liga,Málaga CF,sim,David Larrubia,CA*,24,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Eneko Jauregi Escobar,CA*,30,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Haitam Abaida,CA*,24,Marrocos,Falta no jogo
La Liga,Málaga CF,sim,Joaquín Muñoz,CA*,27,Espanha,Falta no jogo
La Liga,Málaga CF,sim,Julen Lobete,CA*,26,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Aitor Fernández,GOL,35,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Sergio Herrera,GOL,33,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Catena,ZAG,32,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Flavien Boyomo,ZAG,25,Camarões,Falta no jogo
La Liga,CA Osasuna,sim,Jorge Herrando,ZAG,25,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Rockson Yeboah,ZAG,22,Gana,Falta no jogo
La Liga,CA Osasuna,sim,Unai Santos,ZAG,21,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Abel Bretones,LE,26,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Diego Rico,LE,33,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Iñigo Arguibide,LD,21,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Valentin Rosier,LD,30,França,Falta no jogo
La Liga,CA Osasuna,sim,Lucas Torró,VOL,32,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Asier Osambela,MC*,22,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Iker Munoz,MC*,24,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Jon Moncayola,MC,28,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Mauro Echegoyen,MC,21,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Aimar Oroz,MEI,25,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Moi Gómez,MEI,32,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Raúl Moro,PE,24,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Romain Del Castillo,PD,30,França,Falta no jogo
La Liga,CA Osasuna,sim,Rubén García,PD,33,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Ante Budimir,CA,35,Croácia,Falta no jogo
La Liga,CA Osasuna,sim,Jonathan Dubasin,CA*,26,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Kike Barja,CA*,29,Espanha,Falta no jogo
La Liga,CA Osasuna,sim,Raúl,CA,26,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Augusto Batalla,GOL,30,Argentina,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Dani Cárdenas,GOL,29,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Emil Audero,GOL,29,Indonesia,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Florian Lejeune,ZAG,35,França,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Jozhua Vertrouwd,ZAG,22,Holanda,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Luiz Felipe,ZAG,29,Itália,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Marash Kumbulla,ZAG,26,Itália,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Mujaid Sadick,ZAG,26,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Pelayo Fernández,ZAG,23,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Andrei Rațiu,LD,28,Romênia,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Iván Balliu,LD,34,Albania,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Pedrosa,LE,28,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Gnangoro Bouare,MC*,22,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Óscar Valentín,MC,32,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Pathé Ciss,MC,32,Senegal,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Pedro Díaz,MC,28,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Rayane Belaid,MC*,21,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Unai López,MC,31,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Randy Ntekja,MEI,29,Angola,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Álvaro García,PE,34,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Fran Perez,PD,24,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Georgiy Tsitaishvili,PE,26,Georgia,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Jorge de Frutos,PD,29,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Alexandre Alemão,CA,28,Brasil,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Isi Palazón,CA,32,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Raúl de Tomás,CA,32,Espanha,Falta no jogo
La Liga,Rayo Vallecano de Madrid,sim,Sergio Camello,CA,25,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Álvaro Vallés Rosa,GOL,29,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Diego Conde,GOL,28,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Bartra,ZAG,35,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Diego Llorente,ZAG,33,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Júnior Firpo,ZAG*,30,Dominican Republic,Falta no jogo
La Liga,Real Betis Balompié,sim,Natan,ZAG,25,Brasil,Falta no jogo
La Liga,Real Betis Balompié,sim,Valentín Gómez,ZAG,23,Argentina,Falta no jogo
La Liga,Real Betis Balompié,sim,Ángel Ortiz,LD,22,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Francisco Garcia,LE,27,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Héctor Bellerín,LD,31,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Facundo Bernal,VOL,23,Uruguai,Falta no jogo
La Liga,Real Betis Balompié,sim,Marc Roca,VOL,30,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Álvaro Fidalgo,MC,29,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Dani Ceballos,MC,30,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Nelson Deossa,MC,26,Colômbia,Falta no jogo
La Liga,Real Betis Balompié,sim,Pablo Fornals,MC,30,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Giovani Lo Celso,MEI,30,Argentina,Falta no jogo
La Liga,Real Betis Balompié,sim,Isco,MEI,34,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Abdessamad Ezzalzouli,PE,25,Marrocos,Falta no jogo
La Liga,Real Betis Balompié,sim,Aitor Ruibal,PD,30,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Antony,PD,26,Brasil,Falta no jogo
La Liga,Real Betis Balompié,sim,José Antonio Morante,PD,19,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Rodrigo Riquelme,PE,26,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Cucho Hernández,CA,27,Colômbia,Falta no jogo
La Liga,Real Betis Balompié,sim,Iker Losada,CA,25,Espanha,Falta no jogo
La Liga,Real Betis Balompié,sim,Troy Parrott,CA,24,Irlanda,Falta no jogo
La Liga,Real Madrid CF,não,Andriy Lunin,GOL,27,Ucrânia,Falta no jogo
La Liga,Real Madrid CF,não,Thibaut Courtois,GOL,34,Bélgica,Já no jogo
La Liga,Real Madrid CF,não,Antonio Rüdiger,ZAG,33,Alemanha,Já no jogo
La Liga,Real Madrid CF,não,Dean Huijsen,ZAG,21,Espanha,Falta no jogo
La Liga,Real Madrid CF,não,Éder Militão,ZAG,28,Brasil,Já no jogo
La Liga,Real Madrid CF,não,Ibrahima Konaté,ZAG,27,França,Falta no jogo
La Liga,Real Madrid CF,não,Raúl,ZAG,23,Espanha,Falta no jogo
La Liga,Real Madrid CF,não,Álvaro Carreras,LE,23,Espanha,Falta no jogo
La Liga,Real Madrid CF,não,Cucurella,LE,28,Espanha,Falta no jogo
La Liga,Real Madrid CF,não,Denzel Dumfries,LD,30,Holanda,Falta no jogo
La Liga,Real Madrid CF,não,Ferland Mendy,LE,31,França,Falta no jogo
La Liga,Real Madrid CF,não,Trent Alexander-Arnold,LD,28,Inglaterra,Falta no jogo
La Liga,Real Madrid CF,não,Aurélien Tchouameni,VOL,26,França,Falta no jogo
La Liga,Real Madrid CF,não,Eduardo Camavinga,MC,24,França,Falta no jogo
La Liga,Real Madrid CF,não,Federico Valverde,MC,28,Uruguai,Já no jogo
La Liga,Real Madrid CF,não,Thiago Pitarch,MC,19,Espanha,Falta no jogo
La Liga,Real Madrid CF,não,Arda Guler,MEI,21,Turquia,Falta no jogo
La Liga,Real Madrid CF,não,Bernardo Silva,MEI,32,Portugal,No jogo está no Manchester City FC: mover
La Liga,Real Madrid CF,não,Jude Bellingham,MEI,23,Inglaterra,Já no jogo
La Liga,Real Madrid CF,não,Brahim Diaz,PD,27,Marrocos,Falta no jogo
La Liga,Real Madrid CF,não,Rodrygo,PD,25,Brasil,Já no jogo
La Liga,Real Madrid CF,não,Vinicius Junior,PE,26,Brasil,Já no jogo
La Liga,Real Madrid CF,não,Yan Diomandé,PE,20,Costa do Marfim,Falta no jogo
La Liga,Real Madrid CF,não,Carlos Espí,CA,21,Espanha,Falta no jogo
La Liga,Real Madrid CF,não,Endrick,CA,20,Brasil,Já no jogo
La Liga,Real Madrid CF,não,Kylian Mbappé,CA,28,França,Já no jogo
La Liga,Real Sociedad,não,Álex Remiro,GOL,31,Espanha,Já no jogo
La Liga,Real Sociedad,não,Unai Marrero,GOL,25,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Igor Zubeldía,ZAG,29,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Jon Martín,ZAG,20,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Jon Pacheco,ZAG,25,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Luken Beitia,ZAG,22,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Mamadou Sarr,ZAG,21,Senegal,Falta no jogo
La Liga,Real Sociedad,não,Aihen Muñoz,LE,29,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Álvaro Odriozola,LD,31,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Héctor Fort,LD,20,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Jon Aramburu,LD,24,Venezuela,Falta no jogo
La Liga,Real Sociedad,não,Sergio Gómez,LE,26,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Jon Gorrotxategi,VOL,24,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Beñat Turrientes,MC,24,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Carlos Soler,MC,29,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Luka Sučić,MC,24,Croácia,Falta no jogo
La Liga,Real Sociedad,não,Yangel Herrera,MC,28,Venezuela,Falta no jogo
La Liga,Real Sociedad,não,Arsen Zakharyan,MEI,23,Rússia,Falta no jogo
La Liga,Real Sociedad,não,Pablo Marin,MEI,23,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Alex Marchal,PE,19,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Ander Barrenetxea,PE,25,Espanha,Falta no jogo
La Liga,Real Sociedad,não,Gonçalo Guedes,PE,30,Portugal,Falta no jogo
La Liga,Real Sociedad,não,Ochieng,PD,23,Kenya,Falta no jogo
La Liga,Real Sociedad,não,Takefusa Kubo,PD,25,Japão,Já no jogo
La Liga,Real Sociedad,não,Mikel Oyarzabal,CA,29,Espanha,Já no jogo
La Liga,Real Sociedad,não,Orri Steinn Óskarsson,CA,22,Islândia,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Julen Agirrezabala,GOL,26,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Simon Eriksson,GOL,20,Suécia,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Álvaro Mantilla,ZAG*,26,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Facundo González,ZAG,23,Uruguai,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Jeanuel Belocian,ZAG,21,França,Falta no jogo
La Liga,Real Racing Club de Santander,sim,José Manuel,ZAG*,28,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Pablo García,ZAG*,26,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Pablo Ramon,ZAG,25,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Pedro Felipe,ZAG,22,Brasil,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Salinas,ZAG*,19,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Aaron Martín,LE,29,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Matteo Prati,VOL,23,Itália,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Íñigo Sainz Maza,MC*,28,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Iván Martín,MC,27,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Maguette Gueye,MC*,24,Senegal,Falta no jogo
La Liga,Real Racing Club de Santander,sim,André Almeida,MEI,26,Portugal,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Canales,MEI,35,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Iker Luque,PD,21,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Andrés Martín,CA*,27,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Arana,CA*,26,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Asier Villalibre,CA,29,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Giorgi Guliashvili,CA,25,Georgia,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Iñigo Vicente,CA*,28,Espanha,Falta no jogo
La Liga,Real Racing Club de Santander,sim,Yassir Zabiri,CA,21,Marrocos,Falta no jogo
La Liga,Sevilla FC,sim,Fran Gonzalez,GOL,21,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Odisseas Vlachodimos,GOL,32,Grécia,Falta no jogo
La Liga,Sevilla FC,sim,Arouna Sangante,ZAG,24,Senegal,Falta no jogo
La Liga,Sevilla FC,sim,Castrin,ZAG,23,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Fábio Cardoso,ZAG,32,Portugal,Falta no jogo
La Liga,Sevilla FC,sim,Kike Salas,ZAG,24,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Marcão,ZAG,30,Brasil,Falta no jogo
La Liga,Sevilla FC,sim,Gabriel Suazo,LE,29,Chile,Falta no jogo
La Liga,Sevilla FC,sim,Jose Angel Carmona,LD,24,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Juan Iglesias,LD,28,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Julio Díaz,LE,21,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Lucien Agoume,VOL,24,França,Falta no jogo
La Liga,Sevilla FC,sim,Youssouf Fofana,VOL,27,França,Falta no jogo
La Liga,Sevilla FC,sim,Giorgi Kochorashvili,MC,27,Georgia,Falta no jogo
La Liga,Sevilla FC,sim,Jon Guridi,MC,31,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Manu Bueno,MC,22,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Nicolás Guillén,MC,18,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Alfonso González,PE,27,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Chidera Ejuke,PE,28,Nigéria,Falta no jogo
La Liga,Sevilla FC,sim,Félix Correia,PE,25,Portugal,Falta no jogo
La Liga,Sevilla FC,sim,Miguel Ángel Sierra,PD,22,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Ruben Vargas,PE,28,Suíça,Falta no jogo
La Liga,Sevilla FC,sim,Isaac,CA,26,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Lucas Stassin,CA,22,Bélgica,Falta no jogo
La Liga,Sevilla FC,sim,Peque,CA,24,Espanha,Falta no jogo
La Liga,Sevilla FC,sim,Robbie Ure,CA,22,Escócia,Falta no jogo
La Liga,Valencia CF,sim,Cristian,GOL,28,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Kayne van Oevelen,GOL*,23,Holanda,Falta no jogo
La Liga,Valencia CF,sim,Stole Dimitrievski,GOL,33,North Macedonia,Falta no jogo
La Liga,Valencia CF,sim,Cesar Tarrega,ZAG,24,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Copete,ZAG,27,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Iker Córdoba,ZAG,21,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Justin de Haas,ZAG,26,Holanda,Falta no jogo
La Liga,Valencia CF,sim,Mouctar Diakhaby,ZAG,30,Guiné,Falta no jogo
La Liga,Valencia CF,sim,Arnau Martinez,LD,23,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Dimitri Foulquier,LD,33,Guadeloupe,Falta no jogo
La Liga,Valencia CF,sim,Gaya,LE,31,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Jesus Vazquez Alcalde,LE,23,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Pablo Maffeo,LD,29,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Aliou Dieng,VOL,29,Mali,Falta no jogo
La Liga,Valencia CF,sim,Guido Rodríguez,VOL,32,Argentina,Falta no jogo
La Liga,Valencia CF,sim,Pepelu,VOL,28,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Aaron Mayol,MC*,18,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Filip Ugrinic,MC,27,Suíça,Falta no jogo
La Liga,Valencia CF,sim,Javier Guerra,MC,23,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Harvey Elliott,MEI,23,Inglaterra,Falta no jogo
La Liga,Valencia CF,sim,Arnaut Danjuma,PE,29,Holanda,Falta no jogo
La Liga,Valencia CF,sim,David Otorbi,PD,19,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Diego López,PD,24,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Luis Rioja,PD,33,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Ryunosuke Sato,PE,20,Japão,Falta no jogo
La Liga,Valencia CF,sim,Sergi Canós,PE,29,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Aimar Blázquez,CA,20,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Dani Raba,CA,31,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Hugo Duro,CA,27,Espanha,Falta no jogo
La Liga,Valencia CF,sim,Umar Sadiq,CA,29,Nigéria,Falta no jogo
La Liga,Villarreal CF,não,Luiz Lúcio Reis Júnior,GOL,25,Brasil,Falta no jogo
La Liga,Villarreal CF,não,Péter Gulácsi,GOL,36,Hungria,Falta no jogo
La Liga,Villarreal CF,não,Ruben Gomez,GOL,24,Espanha,Falta no jogo
La Liga,Villarreal CF,não,Juan Foyth,ZAG,28,Argentina,Falta no jogo
La Liga,Villarreal CF,não,Logan Costa,ZAG,25,Cape Verde Islands,Falta no jogo
La Liga,Villarreal CF,não,Pau Navarro,ZAG,21,Espanha,Falta no jogo
La Liga,Villarreal CF,não,Renato Veiga,ZAG,23,Portugal,Falta no jogo
La Liga,Villarreal CF,não,Alex Freeman,LD,22,Estados Unidos,Falta no jogo
La Liga,Villarreal CF,não,Carlos Romero,LE,25,Espanha,Falta no jogo
La Liga,Villarreal CF,não,Santiago Mouriño,LD,24,Uruguai,Falta no jogo
La Liga,Villarreal CF,não,Sergi Cardona,LE,27,Espanha,Falta no jogo
La Liga,Villarreal CF,não,Alassane Diatta,MC,21,Senegal,Falta no jogo
La Liga,Villarreal CF,não,Carlos Macià,MC,18,Espanha,Falta no jogo
La Liga,Villarreal CF,não,Nathan-Dylan Saliba,MC,22,Canadá,Falta no jogo
La Liga,Villarreal CF,não,Pape Gueye,MC,27,Senegal,Falta no jogo
La Liga,Villarreal CF,não,Santiago Comesaña,MC,30,Espanha,Falta no jogo
La Liga,Villarreal CF,não,Alberto Moleiro,PE,23,Espanha,Falta no jogo
La Liga,Villarreal CF,não,Ilias Akhomach,PD,22,Marrocos,Falta no jogo
La Liga,Villarreal CF,não,Nicolas Pépé,PD,31,Costa do Marfim,Falta no jogo
La Liga,Villarreal CF,não,Tajon Buchanan,PD,27,Canadá,Falta no jogo
La Liga,Villarreal CF,não,Ayoze Pérez,CA,33,Espanha,Falta no jogo
La Liga,Villarreal CF,não,Georges Mikautadze,CA,26,Georgia,Falta no jogo
La Liga,Villarreal CF,não,Gerard Moreno,CA,34,Espanha,Já no jogo
La Liga,Villarreal CF,não,Nízar El Jmili,CA*,22,Espanha,Falta no jogo
La Liga,Villarreal CF,não,Tani Oluwaseyi,CA,26,Canadá,Falta no jogo
Serie A,Atalanta BC,não,Marco Carnesecchi,GOL,26,Itália,Falta no jogo
Serie A,Atalanta BC,não,Marco Sportiello,GOL,34,Itália,Falta no jogo
Serie A,Atalanta BC,não,Thomas Pompei,GOL*,20,Itália,Falta no jogo
Serie A,Atalanta BC,não,Giorgio Scalvini,ZAG,23,Itália,Falta no jogo
Serie A,Atalanta BC,não,Isak Hien,ZAG,27,Suécia,Falta no jogo
Serie A,Atalanta BC,não,Odilon Kossounou,ZAG,25,Costa do Marfim,Falta no jogo
Serie A,Atalanta BC,não,Relja Obrić,ZAG,20,Sérvia,Falta no jogo
Serie A,Atalanta BC,não,Sead Kolašinac,ZAG,33,Bosnia-Herzegovina,Falta no jogo
Serie A,Atalanta BC,não,Thomas Kristensen,ZAG,24,Dinamarca,Falta no jogo
Serie A,Atalanta BC,não,Gianluca Gaetano,VOL,26,Itália,Falta no jogo
Serie A,Atalanta BC,não,Éderson,MC,27,Brasil,Já no jogo
Serie A,Atalanta BC,não,Franck Kessié,MC,30,Costa do Marfim,Falta no jogo
Serie A,Atalanta BC,não,Mario Pašalić,MC,31,Croácia,Falta no jogo
Serie A,Atalanta BC,não,Charles De Ketelaere,MEI,25,Bélgica,Falta no jogo
Serie A,Atalanta BC,não,Eljif Elmas,MEI,27,North Macedonia,Falta no jogo
Serie A,Atalanta BC,não,Lazar Samardzic,MEI,24,Sérvia,Falta no jogo
Serie A,Atalanta BC,não,Davide Zappacosta,PD,34,Itália,Falta no jogo
Serie A,Atalanta BC,não,Jonathan Rowe,PE,23,Inglaterra,Falta no jogo
Serie A,Atalanta BC,não,Kamal Deen Sulemana,PE,24,Gana,Falta no jogo
Serie A,Atalanta BC,não,Lorenzo Bernasconi,PE,23,Itália,Falta no jogo
Serie A,Atalanta BC,não,Nicola Zalewski,PE,24,Polônia,Falta no jogo
Serie A,Atalanta BC,não,Raoul Bellanova,PD,26,Itália,Falta no jogo
Serie A,Atalanta BC,não,Giacomo Raspadori,CA,26,Itália,Falta no jogo
Serie A,Atalanta BC,não,Gianluca Scamacca,CA,27,Itália,Falta no jogo
Serie A,Atalanta BC,não,Nikola Krstović,CA,26,Montenegro,Falta no jogo
Serie A,Bologna FC 1909,sim,Łukasz Skorupski,GOL,35,Polônia,Falta no jogo
Serie A,Bologna FC 1909,sim,Massimo Pessina,GOL,19,Itália,Falta no jogo
Serie A,Bologna FC 1909,sim,Ukko Happonen,GOL,19,Finlândia,Falta no jogo
Serie A,Bologna FC 1909,sim,Arthur Theate,ZAG,26,Bélgica,Falta no jogo
Serie A,Bologna FC 1909,sim,Eivind Helland,ZAG,21,Noruega,Falta no jogo
Serie A,Bologna FC 1909,sim,Martin Vitík,ZAG,23,Tchéquia,Falta no jogo
Serie A,Bologna FC 1909,sim,Nicolò Casale,ZAG,28,Itália,Falta no jogo
Serie A,Bologna FC 1909,sim,Torbjørn Heggem,ZAG,27,Noruega,Falta no jogo
Serie A,Bologna FC 1909,sim,Emil Holm,LD,26,Suécia,Falta no jogo
Serie A,Bologna FC 1909,sim,Juan Miranda,LE,26,Espanha,Falta no jogo
Serie A,Bologna FC 1909,sim,Lorenzo De Silvestri,LD,38,Itália,Falta no jogo
Serie A,Bologna FC 1909,sim,Matteo Darmian,LD,37,Itália,Falta no jogo
Serie A,Bologna FC 1909,sim,Nadir Zortea,LD,27,Itália,Falta no jogo
Serie A,Bologna FC 1909,sim,Rahim Alhassane,LE,24,Niger,Falta no jogo
Serie A,Bologna FC 1909,sim,Nikola Moro,VOL,28,Croácia,Falta no jogo
Serie A,Bologna FC 1909,sim,Oussama El Azzouzi,VOL,25,Marrocos,Falta no jogo
Serie A,Bologna FC 1909,sim,Lewis Ferguson,MC,27,Escócia,Falta no jogo
Serie A,Bologna FC 1909,sim,Marco Libra,MC*,18,Venezuela,Falta no jogo
Serie A,Bologna FC 1909,sim,Mikel Amondarain,MC,21,Argentina,Falta no jogo
Serie A,Bologna FC 1909,sim,Tommaso Pobega,MC,27,Itália,Falta no jogo
Serie A,Bologna FC 1909,sim,Jens Odgaard,MEI,27,Dinamarca,Falta no jogo
Serie A,Bologna FC 1909,sim,Federico Bernardeschi,PD,32,Itália,Falta no jogo
Serie A,Bologna FC 1909,sim,Nicolò Cambiaghi,PE,26,Itália,Falta no jogo
Serie A,Bologna FC 1909,sim,Riccardo Orsolini,PD,29,Itália,Falta no jogo
Serie A,Bologna FC 1909,sim,Samuel Mbangula,PE,22,Bélgica,Falta no jogo
Serie A,Bologna FC 1909,sim,Artem Dovbyk,CA,29,Ucrânia,No jogo está no AS Roma: mover
Serie A,Bologna FC 1909,sim,Jay Enem,CA,23,Holanda,Falta no jogo
Serie A,Bologna FC 1909,sim,Roberto Piccoli,CA,25,Itália,Falta no jogo
Serie A,Cagliari Calcio,sim,Alen Sherri,GOL,29,Albania,Falta no jogo
Serie A,Cagliari Calcio,sim,Boris Radunović,GOL,30,Sérvia,Falta no jogo
Serie A,Cagliari Calcio,sim,Elia Caprile,GOL,25,Itália,Falta no jogo
Serie A,Cagliari Calcio,sim,Giuseppe Aurelio,ZAG*,26,Itália,Falta no jogo
Serie A,Cagliari Calcio,sim,Juan Martín Rodriguez,ZAG,21,Uruguai,Falta no jogo
Serie A,Cagliari Calcio,sim,Raphael Kofler,ZAG*,21,Itália,Falta no jogo
Serie A,Cagliari Calcio,sim,Yerry Mina,ZAG,32,Colômbia,Falta no jogo
Serie A,Cagliari Calcio,sim,Zé Pedro Figueiredo,ZAG,29,Portugal,Falta no jogo
Serie A,Cagliari Calcio,sim,Adam Obert,LE,24,Eslováquia,Falta no jogo
Serie A,Cagliari Calcio,sim,Riyad Idrissi,LE,21,Itália,Falta no jogo
Serie A,Cagliari Calcio,sim,Yukinari Sugawara,LD,26,Japão,Falta no jogo
Serie A,Cagliari Calcio,sim,Alessandro Romano,VOL,20,Suíça,Falta no jogo
Serie A,Cagliari Calcio,sim,Harry Winks,VOL,30,Inglaterra,Falta no jogo
Serie A,Cagliari Calcio,sim,Alessandro Deiola,MC,31,Itália,Falta no jogo
Serie A,Cagliari Calcio,sim,Ivan Sulev,MC,20,Bulgaria,Falta no jogo
Serie A,Cagliari Calcio,sim,Jacopo Fazzini,MC,23,Itália,Falta no jogo
Serie A,Cagliari Calcio,sim,Joseph Liteta,MC,20,Zambia,Falta no jogo
Serie A,Cagliari Calcio,sim,Michel Adopo,MC,26,França,Falta no jogo
Serie A,Cagliari Calcio,sim,Roberto Gagliardini,MC,32,Itália,Falta no jogo
Serie A,Cagliari Calcio,sim,Yanis Massolin,MC*,24,França,Falta no jogo
Serie A,Cagliari Calcio,sim,Daniel Maldini,MEI,25,Itália,Falta no jogo
Serie A,Cagliari Calcio,sim,Alieu Fadera,PE,25,Gambia,Falta no jogo
Serie A,Cagliari Calcio,sim,Mattia Felici,PE,25,Itália,Falta no jogo
Serie A,Cagliari Calcio,sim,Nicola Grandu,PE,20,Itália,Falta no jogo
Serie A,Cagliari Calcio,sim,Kevin Carlos,CA,25,Espanha,Falta no jogo
Serie A,Cagliari Calcio,sim,Mbala N'Zola,CA*,30,Angola,Falta no jogo
Serie A,Cagliari Calcio,sim,Paul Mendy,CA,19,Senegal,Falta no jogo
Serie A,Cagliari Calcio,sim,Riccardo Ciervo,CA*,24,Itália,Falta no jogo
Serie A,Cagliari Calcio,sim,Yael Trepy,CA,20,França,Falta no jogo
Serie A,Como 1907,sim,Jean Butez,GOL,31,França,Falta no jogo
Serie A,Como 1907,sim,Mauro Vigorito,GOL,36,Itália,Falta no jogo
Serie A,Como 1907,sim,Robert Sánchez,GOL,29,Espanha,Falta no jogo
Serie A,Como 1907,sim,Alberto Dossena,ZAG,28,Itália,Falta no jogo
Serie A,Como 1907,sim,Edoardo Goldaniga,ZAG,33,Itália,Falta no jogo
Serie A,Como 1907,sim,Jacobo Ramón,ZAG*,21,Espanha,Falta no jogo
Serie A,Como 1907,sim,Kaiki,ZAG*,24,Brasil,Falta no jogo
Serie A,Como 1907,sim,Marc-Oliver Kempf,ZAG,31,Alemanha,Falta no jogo
Serie A,Como 1907,sim,Trevoh Chalobah,ZAG,27,Inglaterra,Falta no jogo
Serie A,Como 1907,sim,Willy Kambwala,ZAG,22,DR Congo,Falta no jogo
Serie A,Como 1907,sim,Alex Valle,LE,22,Espanha,Falta no jogo
Serie A,Como 1907,sim,Ivan Smolčić,LD,26,Croácia,Falta no jogo
Serie A,Como 1907,sim,Yan Couto,LD,24,Brasil,Falta no jogo
Serie A,Como 1907,sim,Maximo Perrone,VOL,23,Argentina,Falta no jogo
Serie A,Como 1907,sim,Samuele Ricci,VOL,25,Itália,Falta no jogo
Serie A,Como 1907,sim,Adrian Lahdo,MC,19,Suécia,Falta no jogo
Serie A,Como 1907,sim,Lucas Da Cunha,MC,25,França,Falta no jogo
Serie A,Como 1907,sim,Luis Milla,MC,32,Espanha,Falta no jogo
Serie A,Como 1907,sim,Maxence Caqueret,MC,26,França,Falta no jogo
Serie A,Como 1907,sim,Martin Baturina,MEI,23,Croácia,Falta no jogo
Serie A,Como 1907,sim,Mattia Liberali,MEI,19,Itália,Falta no jogo
Serie A,Como 1907,sim,Nico Paz,MEI,22,Argentina,Falta no jogo
Serie A,Como 1907,sim,Assane Diao,PE,21,Senegal,Falta no jogo
Serie A,Como 1907,sim,Jayden Addai,PD,21,Holanda,Falta no jogo
Serie A,Como 1907,sim,Jesús Rodríguez,PE,21,Espanha,Falta no jogo
Serie A,Como 1907,sim,Anastasios Douvikas,CA,27,Grécia,Falta no jogo
Serie A,Como 1907,sim,Moise Kean,CA,26,Itália,Falta no jogo
Serie A,ACF Fiorentina,sim,David De Gea,GOL,36,Espanha,Falta no jogo
Serie A,ACF Fiorentina,sim,Luca Lezzerini,GOL,31,Itália,Falta no jogo
Serie A,ACF Fiorentina,sim,Oliver Christensen,GOL,27,Dinamarca,Falta no jogo
Serie A,ACF Fiorentina,sim,Luca Ranieri,ZAG,27,Itália,Falta no jogo
Serie A,ACF Fiorentina,sim,Marin Pongračić,ZAG,29,Croácia,Falta no jogo
Serie A,ACF Fiorentina,sim,Radu Drăgușin,ZAG,24,Romênia,Falta no jogo
Serie A,ACF Fiorentina,sim,Víctor Valdepeñas,ZAG,20,Espanha,Falta no jogo
Serie A,ACF Fiorentina,sim,Viery,ZAG,21,Brasil,Falta no jogo
Serie A,ACF Fiorentina,sim,Álex Jiménez,LD,21,Espanha,Falta no jogo
Serie A,ACF Fiorentina,sim,Dodô,LD,28,Brasil,Falta no jogo
Serie A,ACF Fiorentina,sim,Fabiano Parisi,LE,26,Itália,Falta no jogo
Serie A,ACF Fiorentina,sim,João Mário Lopes,LD,26,Portugal,Falta no jogo
Serie A,ACF Fiorentina,sim,Arthur Atta,MC,23,França,Falta no jogo
Serie A,ACF Fiorentina,sim,Cher Ndour,MC,22,Itália,Falta no jogo
Serie A,ACF Fiorentina,sim,Christ Ravynel Inao Oulaï,MC,20,Costa do Marfim,Falta no jogo
Serie A,ACF Fiorentina,sim,Marco Brescianini,MC,26,Itália,Falta no jogo
Serie A,ACF Fiorentina,sim,Nicolò Fagioli,MC,25,Itália,Falta no jogo
Serie A,ACF Fiorentina,sim,Alieu Njie,PE,21,Suécia,Falta no jogo
Serie A,ACF Fiorentina,sim,Franco Mastantuono,PD,19,Argentina,Falta no jogo
Serie A,ACF Fiorentina,sim,Pedro Gonçalves,PE,28,Portugal,Falta no jogo
Serie A,ACF Fiorentina,sim,Riccardo Sottil,PE,27,Itália,Falta no jogo
Serie A,ACF Fiorentina,sim,Wilfried Gnonto,PD,23,Itália,Falta no jogo
Serie A,ACF Fiorentina,sim,Beto,CA,28,Guinea-Bissau,Falta no jogo
Serie A,ACF Fiorentina,sim,Mateo Pellegrino,CA,25,Argentina,Falta no jogo
Serie A,Frosinone Calcio,sim,Lorenzo Palmisani,GOL*,22,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Matteo Pisseri,GOL*,35,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Sebastiano Desplanches,GOL*,23,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Anthony Oyono,ZAG*,25,Gabon,Falta no jogo
Serie A,Frosinone Calcio,sim,Gabriele Bracaglia,ZAG*,23,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Gabriele Calvani,ZAG*,22,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Giorgio Cittadini,ZAG*,24,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Ilario Monterisi,ZAG*,25,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Kevin Akpoguma,ZAG,31,Nigéria,Falta no jogo
Serie A,Frosinone Calcio,sim,Omar Fayed,ZAG,23,Egito,Falta no jogo
Serie A,Frosinone Calcio,sim,Wisdom Amey,ZAG*,21,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Aleksa Terzić,LE,27,Sérvia,Falta no jogo
Serie A,Frosinone Calcio,sim,Enzo Tchato,LD,24,Camarões,Falta no jogo
Serie A,Frosinone Calcio,sim,Anouar El Azzouzi,VOL,25,Marrocos,Falta no jogo
Serie A,Frosinone Calcio,sim,Florian Grillitsch,VOL,31,Áustria,Falta no jogo
Serie A,Frosinone Calcio,sim,Ben Lhassine Kone,MC,26,Costa do Marfim,Falta no jogo
Serie A,Frosinone Calcio,sim,Francesco Gelli,MC*,30,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Giacomo Calò,MC*,29,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Luis Hasa,MC,22,Albania,Falta no jogo
Serie A,Frosinone Calcio,sim,Matteo Cichella,MC*,21,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Patrizio Masini,MC,25,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Romano Schmid,MEI,26,Áustria,Falta no jogo
Serie A,Frosinone Calcio,sim,Alessio Zerbin,PD,27,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Giorgi Kvernadze,PE,23,Georgia,Falta no jogo
Serie A,Frosinone Calcio,sim,Seydou Fini,PD,20,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Antonio Raimondo,CA,22,Itália,Falta no jogo
Serie A,Frosinone Calcio,sim,Daniel Birligea,CA,26,Romênia,Falta no jogo
Serie A,Frosinone Calcio,sim,Farés Ghedjemis,CA*,24,Argélia,Falta no jogo
Serie A,Frosinone Calcio,sim,Tomáš Bobček,CA,25,Eslováquia,Falta no jogo
Serie A,Genoa CFC,sim,Daniele Sommariva,GOL,29,Itália,Falta no jogo
Serie A,Genoa CFC,sim,Franz Stolz,GOL,25,Áustria,Falta no jogo
Serie A,Genoa CFC,sim,Justin Bijlow,GOL,28,Holanda,Falta no jogo
Serie A,Genoa CFC,sim,Rendijs Mihelsons,GOL,18,Latvia,Falta no jogo
Serie A,Genoa CFC,sim,Alessandro Marcandalli,ZAG,24,Itália,Falta no jogo
Serie A,Genoa CFC,sim,Cody Drameh,ZAG*,25,Inglaterra,Falta no jogo
Serie A,Genoa CFC,sim,David Puczka,ZAG*,21,Áustria,Falta no jogo
Serie A,Genoa CFC,sim,Johan Vásquez,ZAG,28,México,Falta no jogo
Serie A,Genoa CFC,sim,Leo Østigård,ZAG,27,Noruega,Falta no jogo
Serie A,Genoa CFC,sim,Lukas Klisys,ZAG,19,Lithuania,Falta no jogo
Serie A,Genoa CFC,sim,Mamedi Doucouré,ZAG,19,França,Falta no jogo
Serie A,Genoa CFC,sim,Marcelo Vaz,ZAG*,19,Guinea-Bissau,Falta no jogo
Serie A,Genoa CFC,sim,Sebastian Otoa,ZAG,22,Dinamarca,Falta no jogo
Serie A,Genoa CFC,sim,Kingsley Ehizibue,LD,31,Holanda,Falta no jogo
Serie A,Genoa CFC,sim,Mario Mitaj,LE,23,Albania,Falta no jogo
Serie A,Genoa CFC,sim,Stefano Sabelli,LD,33,Itália,Falta no jogo
Serie A,Genoa CFC,sim,Morten Frendrup,VOL,25,Dinamarca,Falta no jogo
Serie A,Genoa CFC,sim,Alexsandro Amorim,MC,21,Brasil,Falta no jogo
Serie A,Genoa CFC,sim,Djibril Sow,MC,29,Suíça,Falta no jogo
Serie A,Genoa CFC,sim,Ethan Meichtry,MC,21,Suíça,Falta no jogo
Serie A,Genoa CFC,sim,Mikael Egill Ellertsson,MC,24,Islândia,Falta no jogo
Serie A,Genoa CFC,sim,Samuel Wiafe,MC*,18,Itália,Falta no jogo
Serie A,Genoa CFC,sim,Tommaso Baldanzi,MEI,23,Itália,Falta no jogo
Serie A,Genoa CFC,sim,Hamed Traoré,PE,26,Costa do Marfim,Falta no jogo
Serie A,Genoa CFC,sim,Junior Messias,PD,35,Brasil,Falta no jogo
Serie A,Genoa CFC,sim,Lorenzo Venturino,PD,20,Itália,Falta no jogo
Serie A,Genoa CFC,sim,Stephan El Shaarawy,PE,34,Itália,Falta no jogo
Serie A,Genoa CFC,sim,Elias Havel,CA,23,Áustria,Falta no jogo
Serie A,Genoa CFC,sim,Lorenzo Colombo,CA,24,Itália,Falta no jogo
Serie A,Genoa CFC,sim,Milutin Osmajić,CA,27,Montenegro,Falta no jogo
Serie A,Genoa CFC,sim,Vitor Oliveira,CA*,26,Portugal,Falta no jogo
Serie A,FC Internazionale Milano,não,Ivan Provedel,GOL,32,Itália,Falta no jogo
Serie A,FC Internazionale Milano,não,Josep Martinez,GOL,28,Espanha,Falta no jogo
Serie A,FC Internazionale Milano,não,Raffaele Di Gennaro,GOL,33,Itália,Falta no jogo
Serie A,FC Internazionale Milano,não,Alessandro Bastoni,ZAG,27,Itália,Já no jogo
Serie A,FC Internazionale Milano,não,Benjamin Pavard,ZAG,30,França,Falta no jogo
Serie A,FC Internazionale Milano,não,John Stones,ZAG,32,Inglaterra,Falta no jogo
Serie A,FC Internazionale Milano,não,Manuel Akanji,ZAG,31,Suíça,Falta no jogo
Serie A,FC Internazionale Milano,não,Yann Aurel Bisseck,ZAG,26,Alemanha,Falta no jogo
Serie A,FC Internazionale Milano,não,Carlos,LE,27,Brasil,Falta no jogo
Serie A,FC Internazionale Milano,não,Djed Spence,LE,26,Inglaterra,Falta no jogo
Serie A,FC Internazionale Milano,não,Federico Dimarco,LE,29,Itália,Já no jogo
Serie A,FC Internazionale Milano,não,Aleksandar Stankovic,VOL,21,Sérvia,Falta no jogo
Serie A,FC Internazionale Milano,não,Hakan Çalhanoğlu,VOL,32,Turquia,Falta no jogo
Serie A,FC Internazionale Milano,não,Andy Diouf,MC,23,França,Falta no jogo
Serie A,FC Internazionale Milano,não,Curtis Jones,MC,25,Inglaterra,Falta no jogo
Serie A,FC Internazionale Milano,não,Henrikh Mkhitaryan,MC,37,Armenia,Falta no jogo
Serie A,FC Internazionale Milano,não,Nicolò Barella,MC,29,Itália,Já no jogo
Serie A,FC Internazionale Milano,não,Petar Sucic,MC,23,Croácia,Falta no jogo
Serie A,FC Internazionale Milano,não,Piotr Zieliński,MC,32,Polônia,Falta no jogo
Serie A,FC Internazionale Milano,não,Luis Henrique,PD,25,Brasil,Falta no jogo
Serie A,FC Internazionale Milano,não,Ange-Yoan Bonny,CA,23,Costa do Marfim,Falta no jogo
Serie A,FC Internazionale Milano,não,Francesco Esposito,CA,21,Itália,Falta no jogo
Serie A,FC Internazionale Milano,não,Lautaro Martínez,CA,29,Argentina,Já no jogo
Serie A,FC Internazionale Milano,não,Marcus Thuram-Ulien,CA,29,França,Já no jogo
Serie A,Juventus FC,não,Carlo Pinsoglio,GOL,36,Itália,Falta no jogo
Serie A,Juventus FC,não,Guglielmo Vicario,GOL,30,Itália,No jogo está no Tottenham Hotspur FC: mover
Serie A,Juventus FC,não,Kamil Grabara,GOL,27,Polônia,Falta no jogo
Serie A,Juventus FC,não,Neto,GOL,37,Brasil,Falta no jogo
Serie A,Juventus FC,não,Bremer,ZAG,29,Brasil,Já no jogo
Serie A,Juventus FC,não,Daniele Rugani,ZAG,32,Itália,Falta no jogo
Serie A,Juventus FC,não,Federico Gatti,ZAG,28,Itália,Falta no jogo
Serie A,Juventus FC,não,Jhon Lucumí,ZAG,28,Colômbia,Falta no jogo
Serie A,Juventus FC,não,Lloyd Kelly,ZAG,28,Inglaterra,Falta no jogo
Serie A,Juventus FC,não,Pierre Kalulu,ZAG,26,França,Falta no jogo
Serie A,Juventus FC,não,Andrea Cambiaso,LE,26,Itália,Falta no jogo
Serie A,Juventus FC,não,Juan Cabal,LE,25,Colômbia,Falta no jogo
Serie A,Juventus FC,não,Zeki Çelik,LD,29,Turquia,Falta no jogo
Serie A,Juventus FC,não,Manuel Locatelli,VOL,28,Itália,Falta no jogo
Serie A,Juventus FC,não,Teun Koopmeiners,VOL,28,Holanda,Falta no jogo
Serie A,Juventus FC,não,Douglas Luiz,MC,28,Brasil,Falta no jogo
Serie A,Juventus FC,não,Khéphren Thuram-Ulie,MC,25,França,Falta no jogo
Serie A,Juventus FC,não,Pape Sarr,MC,24,Senegal,Falta no jogo
Serie A,Juventus FC,não,Weston McKennie,MC,28,Estados Unidos,Falta no jogo
Serie A,Juventus FC,não,Edon Zhegrova,PD,27,Kosovo,Falta no jogo
Serie A,Juventus FC,não,Francisco Conceição,PD,24,Portugal,Falta no jogo
Serie A,Juventus FC,não,Jérémie Boga,PE,29,Costa do Marfim,Falta no jogo
Serie A,Juventus FC,não,Kenan Yıldız,PE,21,Turquia,Já no jogo
Serie A,Juventus FC,não,Kerim Alajbegović,PE,19,Bosnia-Herzegovina,Falta no jogo
Serie A,Juventus FC,não,Nicolás González,PE,28,Argentina,Falta no jogo
Serie A,Juventus FC,não,Arkadiusz Milik,CA,32,Polônia,Falta no jogo
Serie A,Juventus FC,não,Jeff Ekhator,CA,20,Itália,Falta no jogo
Serie A,Juventus FC,não,Nick Woltemade,CA,24,Alemanha,Falta no jogo
Serie A,Juventus FC,não,Randal Kolo Muani,CA,28,França,Falta no jogo
Serie A,SS Lazio,sim,Alessio Furlanetto,GOL,24,Itália,Falta no jogo
Serie A,SS Lazio,sim,Christos Mandas,GOL,25,Grécia,Falta no jogo
Serie A,SS Lazio,sim,Davide Renzetti,GOL,20,Itália,Falta no jogo
Serie A,SS Lazio,sim,Edoardo Motta,GOL,21,Itália,Falta no jogo
Serie A,SS Lazio,sim,Danilho Doekhi,ZAG,28,Suriname,Falta no jogo
Serie A,SS Lazio,sim,Diogo Leite,ZAG,27,Portugal,Falta no jogo
Serie A,SS Lazio,sim,Filipe,ZAG,21,Brasil,Falta no jogo
Serie A,SS Lazio,sim,Josip Šutalo,ZAG,26,Croácia,Falta no jogo
Serie A,SS Lazio,sim,Oliver Nielsen,ZAG,23,Dinamarca,Falta no jogo
Serie A,SS Lazio,sim,Ricardo Bordon,ZAG*,20,Brasil,Falta no jogo
Serie A,SS Lazio,sim,Adam Marušić,LD,34,Montenegro,Falta no jogo
Serie A,SS Lazio,sim,Alfonso Pedraza,LE,30,Espanha,Falta no jogo
Serie A,SS Lazio,sim,Luca Pellegrini,LE,27,Itália,Falta no jogo
Serie A,SS Lazio,sim,Manuel Lazzari,LD,33,Itália,Falta no jogo
Serie A,SS Lazio,sim,Mohamed Salim Fares,LE,30,Argélia,Falta no jogo
Serie A,SS Lazio,sim,Nuno Tavares,LE,26,Portugal,Falta no jogo
Serie A,SS Lazio,sim,Romano Floriani,LD,23,Itália,Falta no jogo
Serie A,SS Lazio,sim,Danilo Cataldi,VOL,32,Itália,Falta no jogo
Serie A,SS Lazio,sim,Nicolò Rovella,VOL,25,Itália,Falta no jogo
Serie A,SS Lazio,sim,Reda Belahyane,VOL,22,Marrocos,Falta no jogo
Serie A,SS Lazio,sim,Bruno Galassi,MC*,19,Espanha,Falta no jogo
Serie A,SS Lazio,sim,Davide Frattesi,MC,27,Itália,Falta no jogo
Serie A,SS Lazio,sim,Fisayo Dele-Bashiru,MC,25,Nigéria,Falta no jogo
Serie A,SS Lazio,sim,Kenneth Taylor,MC,24,Holanda,Falta no jogo
Serie A,SS Lazio,sim,Valerio Farcomeni,MC,20,Itália,Falta no jogo
Serie A,SS Lazio,sim,Adrian Przyborek,MEI,19,Polônia,Falta no jogo
Serie A,SS Lazio,sim,Gustav Isaksen,PD,25,Dinamarca,Falta no jogo
Serie A,SS Lazio,sim,Matteo Cancellieri,PD,24,Itália,Falta no jogo
Serie A,SS Lazio,sim,Mattia Zaccagni,PE,31,Itália,Falta no jogo
Serie A,SS Lazio,sim,Tijjani Noslin,PD,27,Holanda,Falta no jogo
Serie A,SS Lazio,sim,Albert Guðmundsson,CA,29,Islândia,Falta no jogo
Serie A,SS Lazio,sim,Andrea Pinamonti,CA,27,Itália,Falta no jogo
Serie A,SS Lazio,sim,Federico Serra,CA,20,Itália,Falta no jogo
Serie A,US Lecce,sim,Alexandru Borbei,GOL,23,Romênia,Falta no jogo
Serie A,US Lecce,sim,Marco Bleve,GOL*,31,Itália,Falta no jogo
Serie A,US Lecce,sim,Plamen Penev,GOL,18,Bulgaria,Falta no jogo
Serie A,US Lecce,sim,Wladimiro Falcone,GOL,31,Itália,Falta no jogo
Serie A,US Lecce,sim,Elijah Scott,ZAG,20,Alemanha,Falta no jogo
Serie A,US Lecce,sim,Gaby Jean,ZAG,26,França,Falta no jogo
Serie A,US Lecce,sim,Jamil Siebert,ZAG,24,Alemanha,Falta no jogo
Serie A,US Lecce,sim,Kialonda Gaspar,ZAG,29,Angola,Falta no jogo
Serie A,US Lecce,sim,Marlon Ubani,ZAG*,21,Alemanha,Falta no jogo
Serie A,US Lecce,sim,Sebastian Esposito,ZAG*,23,Austrália,Falta no jogo
Serie A,US Lecce,sim,Tiago Gabriel,ZAG,22,Portugal,Falta no jogo
Serie A,US Lecce,sim,Ali Dembele,LD,22,França,Falta no jogo
Serie A,US Lecce,sim,Antonino Gallo,LE,26,Itália,Falta no jogo
Serie A,US Lecce,sim,Corrie Ndaba,LE,27,Irlanda,Falta no jogo
Serie A,US Lecce,sim,Danilo Veiga,LD,24,Portugal,Falta no jogo
Serie A,US Lecce,sim,Niko Kovač,VOL,21,Bosnia-Herzegovina,Falta no jogo
Serie A,US Lecce,sim,Olaf Gorter,VOL,21,Holanda,Falta no jogo
Serie A,US Lecce,sim,Oumar Ngom,VOL,22,Mauritania,Falta no jogo
Serie A,US Lecce,sim,Sadik Fofana,VOL,23,Togo,Falta no jogo
Serie A,US Lecce,sim,Ivan Ilić,MC,25,Sérvia,Falta no jogo
Serie A,US Lecce,sim,Lassana Coulibaly,MC,30,Mali,Falta no jogo
Serie A,US Lecce,sim,Medon Berisha,MC,23,Albania,Falta no jogo
Serie A,US Lecce,sim,Mohamed Kaba,MC,25,França,Falta no jogo
Serie A,US Lecce,sim,Youssef Maleh,MC,28,Marrocos,Falta no jogo
Serie A,US Lecce,sim,Omri Gandelman,MEI,26,Israel,Falta no jogo
Serie A,US Lecce,sim,Joel Monteiro,PE,27,Suíça,Falta no jogo
Serie A,US Lecce,sim,Konan N'Dri,PD,26,Costa do Marfim,Falta no jogo
Serie A,US Lecce,sim,Santiago Pierotti,PD,25,Argentina,Falta no jogo
Serie A,US Lecce,sim,Nikola Štulić,CA,25,Sérvia,Falta no jogo
Serie A,US Lecce,sim,Paco Esteban,CA*,20,Espanha,Falta no jogo
Serie A,US Lecce,sim,Willem Geubbels,CA,25,França,Falta no jogo
Serie A,AC Milan,não,Lorenzo Torriani,GOL,21,Itália,Falta no jogo
Serie A,AC Milan,não,Mike Maignan,GOL,31,França,Já no jogo
Serie A,AC Milan,não,Pietro Terracciano,GOL,36,Itália,Falta no jogo
Serie A,AC Milan,não,Fikayo Tomori,ZAG,29,Inglaterra,Falta no jogo
Serie A,AC Milan,não,Filippo Terracciano,ZAG,23,Itália,Falta no jogo
Serie A,AC Milan,não,Gila,ZAG,26,Espanha,Falta no jogo
Serie A,AC Milan,não,Koni De Winter,ZAG,24,Bélgica,Falta no jogo
Serie A,AC Milan,não,Matteo Gabbia,ZAG,27,Itália,Falta no jogo
Serie A,AC Milan,não,Sankhoun Diawara,ZAG*,20,França,Falta no jogo
Serie A,AC Milan,não,Strahinja Pavlović,ZAG,25,Sérvia,Falta no jogo
Serie A,AC Milan,não,Valeri Vladimirov,ZAG,18,Bulgaria,Falta no jogo
Serie A,AC Milan,não,Davide Bartesaghi,LE,21,Itália,Falta no jogo
Serie A,AC Milan,não,Pervis Estupiñán,LE,28,Equador,Falta no jogo
Serie A,AC Milan,não,Ardon Jasari,VOL,24,Suíça,Falta no jogo
Serie A,AC Milan,não,Adrien Rabiot,MC,31,França,No jogo está no Olympique de Marseille: mover
Serie A,AC Milan,não,Christian Comotto,MC*,18,Itália,Falta no jogo
Serie A,AC Milan,não,Luka Modrić,MC,41,Croácia,Falta no jogo
Serie A,AC Milan,não,Ruben Loftus-Cheek,MC,30,Inglaterra,Falta no jogo
Serie A,AC Milan,não,Warren Bondo,MC,23,França,Falta no jogo
Serie A,AC Milan,não,Yunus Musah,MC,24,Estados Unidos,Falta no jogo
Serie A,AC Milan,não,Alphadjo Cisse,MEI,20,Itália,Falta no jogo
Serie A,AC Milan,não,Alexis Saelemaekers,PD,27,Bélgica,Falta no jogo
Serie A,AC Milan,não,Christian Pulisic,PD,28,Estados Unidos,Já no jogo
Serie A,AC Milan,não,Diego Moreira,PE,22,Bélgica,Falta no jogo
Serie A,AC Milan,não,Samuel Chukwueze,PD,27,Nigéria,Falta no jogo
Serie A,AC Milan,não,Francesco Camarda,CA,18,Itália,Falta no jogo
Serie A,AC Milan,não,Gonçalo Ramos,CA,25,Portugal,Falta no jogo
Serie A,AC Milan,não,Omari Hutchinson,CA*,23,Inglaterra,Falta no jogo
Serie A,AC Monza,sim,Aljaž Strajnar,GOL*,19,Eslovênia,Falta no jogo
Serie A,AC Monza,sim,Demba Thiam,GOL*,28,Senegal,Falta no jogo
Serie A,AC Monza,sim,Noel Törnqvist,GOL,24,Suécia,Falta no jogo
Serie A,AC Monza,sim,Adam Bakoune,ZAG*,20,Itália,Falta no jogo
Serie A,AC Monza,sim,Andrea Carboni,ZAG,25,Itália,Falta no jogo
Serie A,AC Monza,sim,Eddy Kouadio,ZAG,20,Itália,Falta no jogo
Serie A,AC Monza,sim,Jan Ziółkowski,ZAG,21,Polônia,Falta no jogo
Serie A,AC Monza,sim,Lorenzo Lucchesi,ZAG,23,Itália,Falta no jogo
Serie A,AC Monza,sim,Saba Goglichidze,ZAG,22,Georgia,Falta no jogo
Serie A,AC Monza,sim,Valentin Antov,ZAG,26,Bulgaria,Falta no jogo
Serie A,AC Monza,sim,Yvan Maye,ZAG,20,França,Falta no jogo
Serie A,AC Monza,sim,Ricardo Mangas,LE,28,Portugal,Falta no jogo
Serie A,AC Monza,sim,Samuele Birindelli,LD,27,Itália,Falta no jogo
Serie A,AC Monza,sim,Leonardo Colombo,VOL,21,Itália,Falta no jogo
Serie A,AC Monza,sim,Ebenezer Akinsanmiro,MC,22,Nigéria,Falta no jogo
Serie A,AC Monza,sim,Mathis Mout,MC*,19,Itália,Falta no jogo
Serie A,AC Monza,sim,Matteo Pessina,MC,29,Itália,Falta no jogo
Serie A,AC Monza,sim,Michael Folorunsho,MC,28,Itália,Falta no jogo
Serie A,AC Monza,sim,Andrea Colpani,MEI,27,Itália,Falta no jogo
Serie A,AC Monza,sim,Manga Foe Ondoa,MEI,21,França,Falta no jogo
Serie A,AC Monza,sim,Cyril Ngonge,PD,26,Bélgica,Falta no jogo
Serie A,AC Monza,sim,Exequiel Zeballos,PD,24,Argentina,Falta no jogo
Serie A,AC Monza,sim,Idrissa Touré,PD,28,Alemanha,Falta no jogo
Serie A,AC Monza,sim,Jay Robinson,PE,19,Inglaterra,Falta no jogo
Serie A,AC Monza,sim,Keïta Baldé,PE,31,Senegal,Falta no jogo
Serie A,AC Monza,sim,Kevin Martins,PD,21,Itália,Falta no jogo
Serie A,AC Monza,sim,Omari Forson,PD,22,Inglaterra,Falta no jogo
Serie A,AC Monza,sim,Patrick Ciurria,PD,31,Itália,Falta no jogo
Serie A,AC Monza,sim,Dany Mota Carvalho,CA,28,Portugal,Falta no jogo
Serie A,AC Monza,sim,Gustavo Varela,CA,21,Portugal,Falta no jogo
Serie A,AC Monza,sim,Patrick Cutrone,CA,28,Itália,Falta no jogo
Serie A,SSC Napoli,não,Alex Meret,GOL,29,Itália,Falta no jogo
Serie A,SSC Napoli,não,Claudio Pugliese,GOL*,18,Itália,Falta no jogo
Serie A,SSC Napoli,não,Nikita Contini Baranovsky,GOL,30,Itália,Falta no jogo
Serie A,SSC Napoli,não,Vanja Milinković-Savić,GOL,29,Sérvia,Falta no jogo
Serie A,SSC Napoli,não,Alessandro Buongiorno,ZAG,27,Itália,Falta no jogo
Serie A,SSC Napoli,não,Amir Rrahmani,ZAG,32,Kosovo,Falta no jogo
Serie A,SSC Napoli,não,Benoît Badiashile,ZAG,25,França,Falta no jogo
Serie A,SSC Napoli,não,Costantino Favasuli,ZAG*,22,Itália,Falta no jogo
Serie A,SSC Napoli,não,Luca Marianucci,ZAG,22,Itália,Falta no jogo
Serie A,SSC Napoli,não,Rafa Marin,ZAG,24,Espanha,Falta no jogo
Serie A,SSC Napoli,não,Sam Beukema,ZAG,28,Holanda,Falta no jogo
Serie A,SSC Napoli,não,Giovanni Di Lorenzo,LD,33,Itália,Já no jogo
Serie A,SSC Napoli,não,Leonardo Spinazzola,LE,33,Itália,Falta no jogo
Serie A,SSC Napoli,não,Mathías Olivera,LE,29,Uruguai,Falta no jogo
Serie A,SSC Napoli,não,Billy Gilmour,VOL,25,Escócia,Falta no jogo
Serie A,SSC Napoli,não,Stanislav Lobotka,VOL,32,Eslováquia,Já no jogo
Serie A,SSC Napoli,não,André Zambo Anguissa,MC,31,Camarões,Falta no jogo
Serie A,SSC Napoli,não,Scott McTominay,MC,30,Escócia,Já no jogo
Serie A,SSC Napoli,não,Antonio Vergara,MEI,23,Itália,Falta no jogo
Serie A,SSC Napoli,não,Kevin De Bruyne,MEI,35,Bélgica,Falta no jogo
Serie A,SSC Napoli,não,Alisson Santos,PE,24,Brasil,Falta no jogo
Serie A,SSC Napoli,não,David Neres,PD,29,Brasil,Falta no jogo
Serie A,SSC Napoli,não,Matteo Politano,PD,33,Itália,Falta no jogo
Serie A,SSC Napoli,não,Noa Lang,PE,27,Holanda,Falta no jogo
Serie A,SSC Napoli,não,Giovane Nascimento,CA,23,Brasil,Falta no jogo
Serie A,SSC Napoli,não,Lorenzo Lucca,CA,26,Itália,Falta no jogo
Serie A,SSC Napoli,não,Rasmus Højlund,CA,23,Dinamarca,Falta no jogo
Serie A,Parma Calcio 1913,sim,Edoardo Corvi,GOL,25,Itália,Falta no jogo
Serie A,Parma Calcio 1913,sim,Giovanni Daffara,GOL,22,Itália,Falta no jogo
Serie A,Parma Calcio 1913,sim,Simone Ghidotti,GOL*,26,Itália,Falta no jogo
Serie A,Parma Calcio 1913,sim,Abdoulaye N'Diaye,ZAG,24,Senegal,Falta no jogo
Serie A,Parma Calcio 1913,sim,Diego Carlos,ZAG,33,Brasil,Falta no jogo
Serie A,Parma Calcio 1913,sim,Dominik Drobnič,ZAG,19,Eslovênia,Falta no jogo
Serie A,Parma Calcio 1913,sim,Lautaro Valenti,ZAG,27,Argentina,Falta no jogo
Serie A,Parma Calcio 1913,sim,Mariano Troilo,ZAG*,23,Argentina,Falta no jogo
Serie A,Parma Calcio 1913,sim,Emanuele Valeri,LE,28,Itália,Falta no jogo
Serie A,Parma Calcio 1913,sim,Enrico Del Prato,LD,27,Itália,Falta no jogo
Serie A,Parma Calcio 1913,sim,Franco Carboni,LE,23,Argentina,Falta no jogo
Serie A,Parma Calcio 1913,sim,Sascha Britschgi,LD,20,Suíça,Falta no jogo
Serie A,Parma Calcio 1913,sim,Hans Nicolussi Caviglia,VOL,26,Itália,Falta no jogo
Serie A,Parma Calcio 1913,sim,Mandela Keita,VOL,24,Bélgica,Falta no jogo
Serie A,Parma Calcio 1913,sim,Abdou-Salam Konate,MC,20,França,Falta no jogo
Serie A,Parma Calcio 1913,sim,Adrián Bernabé,MC,25,Espanha,Falta no jogo
Serie A,Parma Calcio 1913,sim,Christian Ordonez,MC,22,Argentina,Falta no jogo
Serie A,Parma Calcio 1913,sim,Vincent Sierro,MC,31,Suíça,Falta no jogo
Serie A,Parma Calcio 1913,sim,Giovanni Fabbian,MEI,23,Itália,Falta no jogo
Serie A,Parma Calcio 1913,sim,El Bilal Touré,PE,25,Mali,Falta no jogo
Serie A,Parma Calcio 1913,sim,Pontus Almqvist,PD,27,Suécia,Falta no jogo
Serie A,Parma Calcio 1913,sim,José Romero,CA,23,Argentina,Falta no jogo
Serie A,Parma Calcio 1913,sim,Matija Frigan,CA,23,Croácia,Falta no jogo
Serie A,Parma Calcio 1913,sim,Nesta Elphege,CA,25,França,Falta no jogo
Serie A,Parma Calcio 1913,sim,Ousmane Diallo,CA*,19,Espanha,Falta no jogo
Serie A,Parma Calcio 1913,sim,Simone Lontani,CA*,18,Itália,Falta no jogo
Serie A,Parma Calcio 1913,sim,Thomas de Martis,CA,18,Argentina,Falta no jogo
Serie A,AS Roma,não,Devis Vásquez,GOL,28,Colômbia,Falta no jogo
Serie A,AS Roma,não,Giorgio De Marzi,GOL,19,Estados Unidos,Falta no jogo
Serie A,AS Roma,não,Mile Svilar,GOL,27,Sérvia,Falta no jogo
Serie A,AS Roma,não,Pierluigi Gollini,GOL,31,Itália,Falta no jogo
Serie A,AS Roma,não,Daniele Ghilardi,ZAG,23,Itália,Falta no jogo
Serie A,AS Roma,não,Evan N'Dicka,ZAG,27,Costa do Marfim,Falta no jogo
Serie A,AS Roma,não,Gianluca Mancini,ZAG,30,Itália,Falta no jogo
Serie A,AS Roma,não,Konstantinos Koulierakis,ZAG,23,Grécia,Falta no jogo
Serie A,AS Roma,não,Leonardo Balerdi,ZAG,27,Argentina,Falta no jogo
Serie A,AS Roma,não,Mario Hermoso,ZAG,31,Espanha,Falta no jogo
Serie A,AS Roma,não,Devyne Rensch,LD,23,Holanda,Falta no jogo
Serie A,AS Roma,não,Emanuele Lulli,LD,19,Itália,Falta no jogo
Serie A,AS Roma,não,Nahuel Molina,LD,28,Argentina,Falta no jogo
Serie A,AS Roma,não,Wesley,LD,23,Brasil,Falta no jogo
Serie A,AS Roma,não,Bryan Cristante,VOL,31,Itália,Falta no jogo
Serie A,AS Roma,não,Marten de Roon,VOL,35,Holanda,Falta no jogo
Serie A,AS Roma,não,Manu Koné,MC,25,França,Falta no jogo
Serie A,AS Roma,não,Niccolo Pisilli,MC,22,Itália,Falta no jogo
Serie A,AS Roma,não,Lorenzo Pellegrini,MEI,30,Itália,Já no jogo
Serie A,AS Roma,não,Rodrigo Mora,MEI,19,Portugal,Falta no jogo
Serie A,AS Roma,não,Matias Soule,PD,23,Argentina,Falta no jogo
Serie A,AS Roma,não,Antonio Arena,CA*,conferir,Itália,Falta no jogo
Serie A,AS Roma,não,Donyell Malen,CA,27,Holanda,Falta no jogo
Serie A,AS Roma,não,Paulo Dybala,CA,33,Argentina,Já no jogo
Serie A,AS Roma,não,Santiago Castro,CA,22,Argentina,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Arijanet Muric,GOL,28,Kosovo,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Giacomo Satalino,GOL,27,Itália,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Stefano Turati,GOL,25,Itália,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Cas Odenthal,ZAG,26,Holanda,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Duje Ćaleta-Car,ZAG,30,Croácia,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Fali Candé,ZAG,28,Guinea-Bissau,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Fedde Leysen,ZAG,23,Bélgica,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Jay Idzes,ZAG,26,Indonesia,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Josh Doig,ZAG*,24,Escócia,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Edoardo Pieragnolo,LE,23,Itália,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Ignace Van Der Brempt,LD,24,Bélgica,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Rafa Obrador,LE,22,Espanha,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Sebastian Walukiewicz,LD,26,Polônia,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Yeferson Paz,LD,24,Colômbia,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Andrea Ghion,VOL,26,Itália,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Daniel Boloca,VOL,28,Itália,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Ibrahim Sulemana,VOL,23,Gana,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Luca Lipani,VOL,21,Itália,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Nemanja Matić,VOL,38,Sérvia,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Ismaël Koné,MC,24,Canadá,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Kristian Thorstvedt,MC,27,Noruega,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Cristian Volpato,MEI,23,Austrália,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Darryl Bakola,MEI,19,França,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Vasilije Adzic,MEI,20,Montenegro,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Armand Lauriente,PE,28,França,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Benjamín Domínguez,PE,23,Argentina,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Domenico Berardi,PD,32,Itália,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Nicholas Pierini,PD,28,Itália,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Simone Cinquegrano,PD,22,Itália,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Kieron Bowie,CA,24,Escócia,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Laurs Skjellerup,CA,24,Dinamarca,Falta no jogo
Serie A,US Sassuolo Calcio,sim,Sebastiano Esposito,CA,24,Itália,Falta no jogo
Serie A,Torino FC,sim,Diego Mascardi,GOL*,20,Itália,Falta no jogo
Serie A,Torino FC,sim,Franco Israel,GOL,26,Uruguai,Falta no jogo
Serie A,Torino FC,sim,Lapo Siviero,GOL,20,Itália,Falta no jogo
Serie A,Torino FC,sim,Lucas Perri,GOL,29,Brasil,No jogo está no Olympique Lyonnais: mover
Serie A,Torino FC,sim,Ardian Ismajli,ZAG,30,Albania,Falta no jogo
Serie A,Torino FC,sim,Eray Cömert,ZAG,28,Suíça,Falta no jogo
Serie A,Torino FC,sim,Pietro Comuzzo,ZAG,21,Itália,Falta no jogo
Serie A,Torino FC,sim,Saúl Coco,ZAG,27,Equatorial Guinea,Falta no jogo
Serie A,Torino FC,sim,Cristiano Biraghi,LE,34,Itália,Falta no jogo
Serie A,Torino FC,sim,Nathan Patterson,LD,25,Escócia,Falta no jogo
Serie A,Torino FC,sim,Niccolò Fortini,LE,20,Itália,Falta no jogo
Serie A,Torino FC,sim,Rafik Belghali,LD,24,Argélia,Falta no jogo
Serie A,Torino FC,sim,Ricardo Rodriguez,LE,34,Suíça,Falta no jogo
Serie A,Torino FC,sim,Rolando Mandragora,VOL,29,Itália,Falta no jogo
Serie A,Torino FC,sim,Andrea Luongo,MC*,18,Itália,Falta no jogo
Serie A,Torino FC,sim,Cesare Casadei,MC,23,Itália,Falta no jogo
Serie A,Torino FC,sim,Daniel Bragança,MC,27,Portugal,Falta no jogo
Serie A,Torino FC,sim,Emirhan Ilkhan,MC,22,Turquia,Falta no jogo
Serie A,Torino FC,sim,Gvidas Gineitis,MC,22,Lithuania,Falta no jogo
Serie A,Torino FC,sim,Kian Fitz-Jim,MC,23,Holanda,Falta no jogo
Serie A,Torino FC,sim,Gaetano Oristanio,MEI,24,Itália,Falta no jogo
Serie A,Torino FC,sim,Nikola Vlašić,MEI,29,Croácia,Falta no jogo
Serie A,Torino FC,sim,Alessio Cacciamani,PE,19,Itália,Falta no jogo
Serie A,Torino FC,sim,Zakaria Aboukhlal,PD,26,Marrocos,Falta no jogo
Serie A,Torino FC,sim,Che Adams,CA,30,Escócia,Falta no jogo
Serie A,Torino FC,sim,Duván Zapata,CA,35,Colômbia,Falta no jogo
Serie A,Torino FC,sim,Giovanni Simeone,CA,31,Argentina,Falta no jogo
Serie A,Torino FC,sim,Pietro Pellegri,CA,25,Itália,Falta no jogo
Serie A,Torino FC,sim,Sandro Kulenović,CA,27,Croácia,Falta no jogo
Serie A,Udinese Calcio,sim,Bartosz Mrozek,GOL,26,Polônia,Falta no jogo
Serie A,Udinese Calcio,sim,Daniele Padelli,GOL,41,Itália,Falta no jogo
Serie A,Udinese Calcio,sim,Maduka Okoye,GOL,27,Nigéria,Falta no jogo
Serie A,Udinese Calcio,sim,Christian Kabasele,ZAG,35,Bélgica,Falta no jogo
Serie A,Udinese Calcio,sim,David Alaba,ZAG,34,Áustria,Falta no jogo
Serie A,Udinese Calcio,sim,Enzo Ebosse,ZAG,27,Camarões,Falta no jogo
Serie A,Udinese Calcio,sim,James Abankwah,ZAG,22,Irlanda,Falta no jogo
Serie A,Udinese Calcio,sim,Matteo Palma,ZAG,18,Alemanha,Falta no jogo
Serie A,Udinese Calcio,sim,Nicolo Bertola,ZAG,23,Itália,Falta no jogo
Serie A,Udinese Calcio,sim,Oumar Solet,ZAG,26,França,Falta no jogo
Serie A,Udinese Calcio,sim,Alessandro Zanoli,LD,26,Itália,Falta no jogo
Serie A,Udinese Calcio,sim,Hassane Kamara,LE,32,Costa do Marfim,Falta no jogo
Serie A,Udinese Calcio,sim,Mërgim Vojvoda,LD,31,Kosovo,Falta no jogo
Serie A,Udinese Calcio,sim,Jesper Karlström,VOL,31,Suécia,Falta no jogo
Serie A,Udinese Calcio,sim,Jakub Piotrowski,MC,29,Polônia,Falta no jogo
Serie A,Udinese Calcio,sim,Jurgen Ekkelenkamp,MC,26,Holanda,Falta no jogo
Serie A,Udinese Calcio,sim,Lennon Miller,MC,20,Escócia,Falta no jogo
Serie A,Udinese Calcio,sim,Oier Zarraga,MC,27,Espanha,Falta no jogo
Serie A,Udinese Calcio,sim,Sandi Lovric,MC,28,Eslovênia,Falta no jogo
Serie A,Udinese Calcio,sim,Giorgi Chakvetadze,MEI,27,Georgia,Falta no jogo
Serie A,Udinese Calcio,sim,Unai Gomez,MEI,23,Espanha,Falta no jogo
Serie A,Udinese Calcio,sim,Juan Arizala,PE,21,Colômbia,Falta no jogo
Serie A,Udinese Calcio,sim,Lazar Jovanovic,PD,20,Sérvia,Falta no jogo
Serie A,Udinese Calcio,sim,Giulio Vinciati,CA,19,Itália,Falta no jogo
Serie A,Udinese Calcio,sim,Idrissa Guèye,CA,20,Senegal,Falta no jogo
Serie A,Udinese Calcio,sim,Keinan Davis,CA,28,Inglaterra,Falta no jogo
Serie A,Udinese Calcio,sim,Nicolò Zaniolo,CA,27,Itália,Falta no jogo
Serie A,Udinese Calcio,sim,Vakoun Issouf Bayo,CA,29,Costa do Marfim,Falta no jogo
Serie A,Venezia FC,sim,Alessio Pozzi,GOL*,26,Itália,Falta no jogo
Serie A,Venezia FC,sim,Filip Stankovic,GOL,24,Sérvia,Falta no jogo
Serie A,Venezia FC,sim,Lorenzo Montipò,GOL,30,Itália,Falta no jogo
Serie A,Venezia FC,sim,Matteo Grandi,GOL,34,Itália,Falta no jogo
Serie A,Venezia FC,sim,Ale Gomes,ZAG*,18,Espanha,Falta no jogo
Serie A,Venezia FC,sim,Armel Bella Kotchap,ZAG,25,Alemanha,Falta no jogo
Serie A,Venezia FC,sim,Joel Schingtienne,ZAG,24,Bélgica,Falta no jogo
Serie A,Venezia FC,sim,Juan Jesus,ZAG,35,Brasil,Falta no jogo
Serie A,Venezia FC,sim,Marin Šverko,ZAG,28,Croácia,Falta no jogo
Serie A,Venezia FC,sim,Matias Moreno,ZAG,23,Argentina,Falta no jogo
Serie A,Venezia FC,sim,Redouane Halhal,ZAG,23,Marrocos,Falta no jogo
Serie A,Venezia FC,sim,Rufai Mohammed,ZAG,20,Gana,Falta no jogo
Serie A,Venezia FC,sim,Antoine Hainaut,LD,24,França,Falta no jogo
Serie A,Venezia FC,sim,Bartol Franjić,LE,26,Croácia,Falta no jogo
Serie A,Venezia FC,sim,Pasquale Mazzocchi,LD,31,Itália,Falta no jogo
Serie A,Venezia FC,sim,Richie Sagrado,LD,22,Bélgica,Falta no jogo
Serie A,Venezia FC,sim,Ridgeciano Haps,LE,33,Suriname,Falta no jogo
Serie A,Venezia FC,sim,Thierry Correia,LD,27,Portugal,Falta no jogo
Serie A,Venezia FC,sim,Alfred Duncan,MC,33,Gana,Falta no jogo
Serie A,Venezia FC,sim,Gianluca Busio,MC,24,Estados Unidos,Falta no jogo
Serie A,Venezia FC,sim,Kike Pérez,MC,29,Espanha,Falta no jogo
Serie A,Venezia FC,sim,Lamine Dabo,MC,22,Espanha,Falta no jogo
Serie A,Venezia FC,sim,Lorenzo Berardi,MC*,20,Itália,Falta no jogo
Serie A,Venezia FC,sim,Matteo Dagasso,MC*,22,Itália,Falta no jogo
Serie A,Venezia FC,sim,Þórir Jóhann Helgason,MC,26,Islândia,Falta no jogo
Serie A,Venezia FC,sim,Simon Sohm,MC,25,Suíça,Falta no jogo
Serie A,Venezia FC,sim,Simone Panada,MC*,24,Itália,Falta no jogo
Serie A,Venezia FC,sim,Toma Bašić,MC,30,Croácia,Falta no jogo
Serie A,Venezia FC,sim,Toni Fernández,MEI,18,Espanha,Falta no jogo
Serie A,Venezia FC,sim,Kornel Lisman,PE,20,Polônia,Falta no jogo
Serie A,Venezia FC,sim,Akor Adams,CA,26,Nigéria,Falta no jogo
Serie A,Venezia FC,sim,Albion Rrahmani,CA,26,Kosovo,Falta no jogo
Serie A,Venezia FC,sim,Andrea Adorante,CA*,26,Itália,Falta no jogo
Serie A,Venezia FC,sim,John Yeboah,CA,26,Equador,Falta no jogo
Serie A,Venezia FC,sim,Lion Lauberbach,CA,28,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Finn Dahmen,GOL,28,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Nediljko Labrović,GOL,27,Croácia,Falta no jogo
Bundesliga,FC Augsburg,sim,Tom Wisbereit,GOL,19,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Calvin Brackelmann,ZAG*,27,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Chrislain Matsima,ZAG,24,França,Falta no jogo
Bundesliga,FC Augsburg,sim,Jeffrey Gouweleeuw,ZAG,35,Holanda,Falta no jogo
Bundesliga,FC Augsburg,sim,Juma Bah,ZAG,20,Sierra Leone,Falta no jogo
Bundesliga,FC Augsburg,sim,Noahkai Banks,ZAG,20,Estados Unidos,Falta no jogo
Bundesliga,FC Augsburg,sim,Hennes Behrens,LE,21,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Marius Wolf,LD,31,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Young-woo Seol,LD,28,Coreia do Sul,Falta no jogo
Bundesliga,FC Augsburg,sim,Robin Fellhauer,VOL,28,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Tim Breithaupt,VOL,24,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Tim Schnitzer,VOL,18,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Yannik Keitel,VOL,26,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Han-Noah Massengo,MC,25,França,Falta no jogo
Bundesliga,FC Augsburg,sim,Loris Husic,MC*,18,Áustria,Falta no jogo
Bundesliga,FC Augsburg,sim,Sima Suso,MC*,21,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Alexis Claude Maurice,MEI,28,França,Falta no jogo
Bundesliga,FC Augsburg,sim,Anton Kade,MEI,22,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Arijon Ibrahimovic,MEI,21,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Fabian Rieder,MEI,24,Suíça,Falta no jogo
Bundesliga,FC Augsburg,sim,Faik Sakar,MEI,18,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Mert Kömür,MEI,21,Alemanha,Falta no jogo
Bundesliga,FC Augsburg,sim,Michael Gregoritsch,CA,32,Áustria,Falta no jogo
Bundesliga,FC Augsburg,sim,Rodrigo Ribeiro,CA,21,Portugal,Falta no jogo
Bundesliga,FC Augsburg,sim,Steve Mounié,CA,32,Benin,Falta no jogo
Bundesliga,FC Augsburg,sim,Uchenna Ogundu,CA,20,Nigéria,Falta no jogo
Bundesliga,FC Bayern München,não,Jonas Urbig,GOL,23,Alemanha,Falta no jogo
Bundesliga,FC Bayern München,não,Manuel Neuer,GOL,40,Alemanha,Já no jogo
Bundesliga,FC Bayern München,não,Sven Ulreich,GOL,38,Alemanha,Falta no jogo
Bundesliga,FC Bayern München,não,Dayot Upamecano,ZAG,28,França,Falta no jogo
Bundesliga,FC Bayern München,não,Hiroki Ito,ZAG,27,Japão,Falta no jogo
Bundesliga,FC Bayern München,não,Jonathan Tah,ZAG,30,Alemanha,Falta no jogo
Bundesliga,FC Bayern München,não,Min-Jae Kim,ZAG,30,Coreia do Sul,Falta no jogo
Bundesliga,FC Bayern München,não,Alphonso Davies,LE,26,Canadá,Falta no jogo
Bundesliga,FC Bayern München,não,Josip Stanišić,LD,26,Croácia,Falta no jogo
Bundesliga,FC Bayern München,não,Konrad Laimer,LD,29,Áustria,Falta no jogo
Bundesliga,FC Bayern München,não,Nathaniel Brown,LE,23,Alemanha,Falta no jogo
Bundesliga,FC Bayern München,não,Sacha Boey,LD,26,França,Falta no jogo
Bundesliga,FC Bayern München,não,Aleksandar Pavlović,VOL,22,Alemanha,Falta no jogo
Bundesliga,FC Bayern München,não,David Daiber,VOL,19,Portugal,Falta no jogo
Bundesliga,FC Bayern München,não,Joshua Kimmich,VOL,31,Alemanha,Já no jogo
Bundesliga,FC Bayern München,não,Bara Ndiaye,MC,19,Senegal,Falta no jogo
Bundesliga,FC Bayern München,não,Tom Bischof,MC,21,Alemanha,Falta no jogo
Bundesliga,FC Bayern München,não,Ismael Saibari,MEI,25,Marrocos,Falta no jogo
Bundesliga,FC Bayern München,não,Jamal Musiala,MEI,23,Alemanha,Já no jogo
Bundesliga,FC Bayern München,não,Lennart Karl,MEI,18,Alemanha,Falta no jogo
Bundesliga,FC Bayern München,não,Luis Díaz,PE,29,Colômbia,No jogo está no Liverpool FC: mover
Bundesliga,FC Bayern München,não,Michael Olise,PD,25,França,Falta no jogo
Bundesliga,FC Bayern München,não,Harry Kane,CA,33,Inglaterra,Já no jogo
Bundesliga,FC Bayern München,não,Noah Codjo-Evora,CA*,19,França,Falta no jogo
Bundesliga,FC Bayern München,não,Serge Gnabry,CA,31,Alemanha,Falta no jogo
Bundesliga,FC Bayern München,não,Tim Binder,CA*,19,Alemanha,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Alexander Schlager,GOL,30,Áustria,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Karl Jakob Hein,GOL,24,Estonia,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Markus Kolke,GOL,36,Alemanha,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Stefan Smarkalev,GOL,19,Bulgaria,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Amos Pieper,ZAG,28,Alemanha,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Marco Friedl,ZAG,28,Áustria,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Mick Schmetgens,ZAG,19,Alemanha,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Moussa N'Diaye,ZAG*,24,Senegal,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Niklas Stark,ZAG,31,Alemanha,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Oskar Wójcik,ZAG,23,Polônia,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Arthur Augusto,LD,23,Brasil,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Felix Agu,LE,27,Nigéria,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Mitchell Weiser,LD,32,Alemanha,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Olivier Deman,LE,26,Bélgica,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Senne Lynen,VOL,27,Bélgica,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Skelly Alvero,VOL,24,França,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Youri Regeer,VOL,23,Holanda,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Dariusz Stalmach,MC*,21,Polônia,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Jens Stage,MC,30,Dinamarca,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Ludovit Reis,MC,26,Holanda,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Chuki,MEI,22,Espanha,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Eren Dinkci,PD,25,Turquia,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Justin Njinmah,PD,26,Alemanha,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Marco Grüll,PE,28,Áustria,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Cédric Itten,CA,30,Suíça,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Keke Topp,CA,22,Alemanha,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Kenny Quetant,CA,20,França,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Niclas Füllkrug,CA,33,Alemanha,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Paul Erevbenagie,CA*,19,Alemanha,Falta no jogo
Bundesliga,SV Werder Bremen,sim,Salim Musah,CA,20,Alemanha,Falta no jogo
Bundesliga,Borussia Dortmund,não,Alexander Meyer,GOL,35,Alemanha,Falta no jogo
Bundesliga,Borussia Dortmund,não,Gregor Kobel,GOL,29,Suíça,Já no jogo
Bundesliga,Borussia Dortmund,não,Patrick Drewes,GOL,33,Alemanha,Falta no jogo
Bundesliga,Borussia Dortmund,não,Silas Ostrzinski,GOL,23,Alemanha,Falta no jogo
Bundesliga,Borussia Dortmund,não,Emre Can,ZAG,32,Alemanha,Falta no jogo
Bundesliga,Borussia Dortmund,não,Filippo Mané,ZAG,21,Itália,Falta no jogo
Bundesliga,Borussia Dortmund,não,Kouakou Gadou,ZAG,19,França,Falta no jogo
Bundesliga,Borussia Dortmund,não,Luca Reggiani,ZAG,18,Itália,Falta no jogo
Bundesliga,Borussia Dortmund,não,Nico Schlotterbeck,ZAG,27,Alemanha,Já no jogo
Bundesliga,Borussia Dortmund,não,Ramy Bensebaini,ZAG,31,Argélia,Falta no jogo
Bundesliga,Borussia Dortmund,não,Waldemar Anton,ZAG,30,Alemanha,Falta no jogo
Bundesliga,Borussia Dortmund,não,Daniel Svensson,LE,24,Suécia,Falta no jogo
Bundesliga,Borussia Dortmund,não,Julian Ryerson,LD,29,Noruega,Falta no jogo
Bundesliga,Borussia Dortmund,não,Kaua Prates,LE,18,Brasil,Falta no jogo
Bundesliga,Borussia Dortmund,não,Mussa Kaba,VOL,18,Alemanha,Falta no jogo
Bundesliga,Borussia Dortmund,não,Carney Chukwuemeka,MC,23,Áustria,Falta no jogo
Bundesliga,Borussia Dortmund,não,Enzo dos Santos,MC,17,Luxembourg,Falta no jogo
Bundesliga,Borussia Dortmund,não,Felix Kalu Nmecha,MC,26,Alemanha,Falta no jogo
Bundesliga,Borussia Dortmund,não,Ioannis Konstantelias,MC*,23,Grécia,Falta no jogo
Bundesliga,Borussia Dortmund,não,Jobe Bellingham,MC,21,Inglaterra,Falta no jogo
Bundesliga,Borussia Dortmund,não,Joey Veerman,MC,28,Holanda,Falta no jogo
Bundesliga,Borussia Dortmund,não,Justin Lerma,MC*,18,Equador,Falta no jogo
Bundesliga,Borussia Dortmund,não,Marcel Sabitzer,MC,32,Áustria,Falta no jogo
Bundesliga,Borussia Dortmund,não,Ethan Nwaneri,MEI,19,Inglaterra,Falta no jogo
Bundesliga,Borussia Dortmund,não,Konstantinos Karetsas,MEI,19,Bélgica,Falta no jogo
Bundesliga,Borussia Dortmund,não,Mathis Albert,PE,17,Estados Unidos,Falta no jogo
Bundesliga,Borussia Dortmund,não,Fábio Silva,CA,24,Portugal,Falta no jogo
Bundesliga,Borussia Dortmund,não,Maximilian Beier,CA,24,Alemanha,Falta no jogo
Bundesliga,Borussia Dortmund,não,Samuele Inácio,CA,18,Itália,Falta no jogo
Bundesliga,Borussia Dortmund,não,Sehrou Guirassy,CA,30,Guiné,Já no jogo
Bundesliga,SV 07 Elversberg,sim,Elias Etringer,GOL*,19,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Frank Lehmann,GOL*,37,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Nicolas Kristof,GOL*,27,Áustria,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Tim Boss,GOL*,33,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Florian Le Joncour,ZAG*,31,França,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Jan Gyamerah,ZAG*,31,Gana,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Lasse Günther,ZAG*,23,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Luca Sirch,ZAG*,27,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Luis Seifert,ZAG*,22,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Lukas Pinckert,ZAG*,26,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Maximilian Rohr,ZAG*,31,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Look Sa Nicholas Mickelson,LE,27,Thailand,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Amara Condé,VOL,29,Guiné,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Felix Keidel,MC*,23,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Frederik Schmahl,MC*,24,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Łukasz Poręba,MC*,26,Polônia,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Francis Onyeka,MEI,19,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Maurice Krattenmacher,MEI,21,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Noah Darvich,MEI,20,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Cole Campbell,PD,20,Estados Unidos,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Lukas Petkov,PD,26,Bulgaria,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,David Mokwa Ntusu,CA,22,França,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Luca Pfeiffer,CA*,30,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Luca Schnellbacher,CA*,32,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Noel Futkeu,CA*,24,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Raif Adam,CA*,21,Alemanha,Falta no jogo
Bundesliga,SV 07 Elversberg,sim,Tom Zimmerschied,CA*,28,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Martin James,GOL,18,França,Falta no jogo
Bundesliga,1. FC Köln,sim,Marvin Schwäbe,GOL,31,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Matthias Köbbing,GOL,29,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Ron-Robert Zieler,GOL,37,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Jahmai Simpson-Pusey,ZAG,21,Inglaterra,Falta no jogo
Bundesliga,1. FC Köln,sim,Joël Schmied,ZAG,28,Suíça,Falta no jogo
Bundesliga,1. FC Köln,sim,Luka Lochoshvili,ZAG,28,Georgia,Falta no jogo
Bundesliga,1. FC Köln,sim,Rav van den Berg,ZAG,22,Holanda,Falta no jogo
Bundesliga,1. FC Köln,sim,Timo Hübers,ZAG,30,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Borna Sosa,LE,28,Croácia,Falta no jogo
Bundesliga,1. FC Köln,sim,Gideon Mensah,LE,28,Gana,Falta no jogo
Bundesliga,1. FC Köln,sim,Sebastian Sebulonsen,LD,26,Noruega,Falta no jogo
Bundesliga,1. FC Köln,sim,Ellyes Skhiri,VOL,31,Tunísia,Falta no jogo
Bundesliga,1. FC Köln,sim,Paul Okon-Engstler,VOL,21,Austrália,Falta no jogo
Bundesliga,1. FC Köln,sim,Tom Krauß,VOL,25,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Gil Neves,MC*,18,Portugal,Falta no jogo
Bundesliga,1. FC Köln,sim,Ísak Bergmann Jóhannesson,MC,23,Islândia,Falta no jogo
Bundesliga,1. FC Köln,sim,Alessio Castro-Montes,PD,29,Bélgica,Falta no jogo
Bundesliga,1. FC Köln,sim,Jan Thielmann,PD,24,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Linton Maina,PE,27,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Marius Bülter,PE,33,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Mikey Moore,PE,19,Inglaterra,Falta no jogo
Bundesliga,1. FC Köln,sim,Reigan Heskey,PE,18,Inglaterra,Falta no jogo
Bundesliga,1. FC Köln,sim,Said El Mala,PE,20,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Gian-Luca Waldschmidt,CA,30,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Imad Rondić,CA,27,Bosnia-Herzegovina,Falta no jogo
Bundesliga,1. FC Köln,sim,Malek El Mala,CA,21,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Ragnar Ache,CA,28,Alemanha,Falta no jogo
Bundesliga,1. FC Köln,sim,Thijs Dallinga,CA,26,Holanda,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Amil Siljevic,GOL,19,Alemanha,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Jens Grahl,GOL,38,Alemanha,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Kauã Santos,GOL,23,Brasil,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Noah Atubolu,GOL,24,Alemanha,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Jeremiaha Maluze,ZAG*,22,Alemanha,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Lilian Brassier,ZAG,27,França,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Nnamdi Collins,ZAG,22,Alemanha,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Otávio,ZAG,21,Brasil,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Robin Koch,ZAG,30,Alemanha,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Elias Baum,LD,21,Alemanha,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Keita Kosugi,LE,20,Japão,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Timmy Chandler,LD,36,Estados Unidos,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Noel Aseko Nkili,VOL,21,Alemanha,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Raphael Onyedika,VOL,25,Nigéria,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Niko Iličević,MC*,16,Alemanha,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Oscar Højlund,MC,21,Dinamarca,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Can Uzun,MEI,21,Turquia,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Fares Chaïbi,MEI,24,Argélia,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Love Arrhov,MEI,18,Suécia,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Mario Götze,MEI,34,Alemanha,Já no jogo
Bundesliga,Eintracht Frankfurt,não,Ansgar Knauff,PD,24,Alemanha,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Ayoube Amaimouni-Echghouyab,PD,22,Marrocos,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Malik Pimpong,PE,18,Dinamarca,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Ritsu Doan,PD,28,Japão,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Jessic Ngankam,CA,26,Alemanha,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Jonathan Burkardt,CA,26,Alemanha,Falta no jogo
Bundesliga,Eintracht Frankfurt,não,Younes Ebnoutalib,CA,23,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Florian Müller,GOL,29,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Jannik Huth,GOL,32,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Mio Backhaus,GOL,22,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Anthony Jung,ZAG,35,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Berkay Yılmaz,ZAG*,21,Turquia,Falta no jogo
Bundesliga,SC Freiburg,sim,Ifechukwu Ogbus,ZAG,21,Suíça,Falta no jogo
Bundesliga,SC Freiburg,sim,Matthias Ginter,ZAG,32,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Max Rosenfelder,ZAG,23,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Philipp Lienhart,ZAG,30,Áustria,Falta no jogo
Bundesliga,SC Freiburg,sim,Christian Günter,LE,33,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Jordy Makengo,LE,25,França,Falta no jogo
Bundesliga,SC Freiburg,sim,Lukas Kübler,LD,34,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Philipp Treu,LD,26,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Patrick Osterhage,VOL,26,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Rihito Yamamoto,VOL,25,Japão,Falta no jogo
Bundesliga,SC Freiburg,sim,Yannik Engelhardt,VOL,25,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Maximilian Eggestein,MC,30,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Rouven Tarnutzer,MC,19,Suíça,Falta no jogo
Bundesliga,SC Freiburg,sim,Cyriaque Irié,PD,21,Burkina Faso,Falta no jogo
Bundesliga,SC Freiburg,sim,Derry Scherhant,PE,24,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Florent Muslija,PE,28,Kosovo,Falta no jogo
Bundesliga,SC Freiburg,sim,Jan-Niklas Beste,PD,27,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Vincenzo Grifo,PE,33,Itália,Falta no jogo
Bundesliga,SC Freiburg,sim,Igor Matanovic,CA,23,Croácia,Falta no jogo
Bundesliga,SC Freiburg,sim,Keisuke Goto,CA,21,Japão,Falta no jogo
Bundesliga,SC Freiburg,sim,Lucas Höler,CA,32,Alemanha,Falta no jogo
Bundesliga,SC Freiburg,sim,Yuito Suzuki,CA,25,Japão,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Luca Philipp,GOL,26,Alemanha,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Lukas Petersson,GOL,22,Islândia,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Oliver Baumann,GOL,36,Alemanha,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Albian Hajdari,ZAG,23,Kosovo,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Koki Machida,ZAG,29,Japão,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Natnael Abraha,ZAG*,18,Alemanha,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Ozan Kabak,ZAG,26,Turquia,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Robin Hranac,ZAG,26,Tchéquia,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Sean Dulic,ZAG*,21,Alemanha,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Bernardo,LE,31,Brasil,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Mats Rots,LE,20,Holanda,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Valentin Gendrey,LD,26,França,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Vladimir Coufal,LD,34,Tchéquia,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Luis Engelns,VOL,19,Alemanha,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Wouter Burger,VOL,25,Holanda,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Bambase Conte,MC*,23,Alemanha,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Cajetan Lenz,MC*,20,Alemanha,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Leon Avdullahu,MC*,35,Kosovo,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Nathan De Cat,MC,18,Bélgica,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Adam Daghim,PD,21,Dinamarca,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Alexander Prass,PE,25,Áustria,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Patrick Wimmer,PD,25,Áustria,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Adam Hložek,CA,24,Tchéquia,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Andrej Kramarić,CA,35,Croácia,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Fisnik Asllani,CA,24,Kosovo,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Max Moerstedt,CA,20,Alemanha,Falta no jogo
Bundesliga,TSG 1899 Hoffenheim,sim,Tim Lemperle,CA,24,Alemanha,Falta no jogo
Bundesliga,Hamburger SV,sim,Daniel Fernandes,GOL,34,Portugal,Falta no jogo
Bundesliga,Hamburger SV,sim,Elias Lahti,GOL*,17,Finlândia,Falta no jogo
Bundesliga,Hamburger SV,sim,Fernando Dickes,GOL,19,Alemanha,Falta no jogo
Bundesliga,Hamburger SV,sim,Sander Tangvik,GOL,24,Noruega,Falta no jogo
Bundesliga,Hamburger SV,sim,Jason-Dean Bissi Mouelle,ZAG*,18,Alemanha,Falta no jogo
Bundesliga,Hamburger SV,sim,Jordan Torunarigha,ZAG,29,Nigéria,Falta no jogo
Bundesliga,Hamburger SV,sim,Mario Vušković,ZAG*,25,Croácia,Falta no jogo
Bundesliga,Hamburger SV,sim,Nicolás Capaldo,ZAG*,29,Argentina,Falta no jogo
Bundesliga,Hamburger SV,sim,Sebastiaan Bornauw,ZAG,27,Bélgica,Falta no jogo
Bundesliga,Hamburger SV,sim,Shafiq Nandja,ZAG,19,Alemanha,Falta no jogo
Bundesliga,Hamburger SV,sim,Warmed Omari,ZAG,26,Comoros,Falta no jogo
Bundesliga,Hamburger SV,sim,David Wolfe,LE,24,Noruega,Falta no jogo
Bundesliga,Hamburger SV,sim,Louis Lemke,LE,17,Alemanha,Falta no jogo
Bundesliga,Hamburger SV,sim,Miro Muheim,LE,28,Suíça,Falta no jogo
Bundesliga,Hamburger SV,sim,Zakaria El Ouahdi,LD,25,Marrocos,Falta no jogo
Bundesliga,Hamburger SV,sim,Nicolai Remberg,VOL,26,Alemanha,Falta no jogo
Bundesliga,Hamburger SV,sim,Albert Sambi Lokonga,MC,27,Bélgica,Falta no jogo
Bundesliga,Hamburger SV,sim,Bilal Nadir,MC,23,França,Falta no jogo
Bundesliga,Hamburger SV,sim,Kofi Amoako,MC*,21,Alemanha,Falta no jogo
Bundesliga,Hamburger SV,sim,Albert Gronbaek Erlykke,MEI,25,Dinamarca,Falta no jogo
Bundesliga,Hamburger SV,sim,Fabio Vieira,MEI,26,Portugal,Falta no jogo
Bundesliga,Hamburger SV,sim,Immanuel Pherai,MEI,25,Suriname,Falta no jogo
Bundesliga,Hamburger SV,sim,Martin Adeline,MEI,23,França,Falta no jogo
Bundesliga,Hamburger SV,sim,Alexander Røssing-Lelesiit,PE,19,Noruega,Falta no jogo
Bundesliga,Hamburger SV,sim,Bakery Jatta,PD,28,Gambia,Falta no jogo
Bundesliga,Hamburger SV,sim,Otto Stange,CA,19,Alemanha,Falta no jogo
Bundesliga,Hamburger SV,sim,Patson Daka,CA,28,Zambia,Falta no jogo
Bundesliga,Hamburger SV,sim,Terem Moffi,CA,27,Nigéria,Falta no jogo
Bundesliga,Hamburger SV,sim,Yussuf Poulsen,CA*,32,Dinamarca,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Janis Blaswich,GOL,35,Alemanha,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Mark Flekken,GOL,33,Holanda,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Niklas Lomb,GOL,33,Alemanha,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Edmond Tapsoba,ZAG,27,Burkina Faso,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Facundo Medina,ZAG,27,Argentina,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Jarell Quansah,ZAG,23,Inglaterra,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Loïc Bade,ZAG,26,França,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Tim Oermann,ZAG,23,Alemanha,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Guela Doué,LD,24,Costa do Marfim,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Lucas Vázquez,LD,35,Espanha,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Miguel Gutiérrez,LE,25,Espanha,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Ignacio Fernández,VOL,24,Argentina,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Robert Andrich,VOL,32,Alemanha,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Aleix García,MC,29,Espanha,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Kennet Eichhorn,MC*,17,Alemanha,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Ibrahim Maza,MEI,21,Argélia,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Jonas Hofmann,MEI,34,Alemanha,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Malik Tillman,MEI,24,Estados Unidos,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Afonso Moreira,PE,21,Portugal,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Eliesse Ben Seghir,PE,21,França,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Martin Terrier,PE,29,França,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Montrell Culbreath,PD,19,Alemanha,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Moussa Diaby,PD,27,França,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Nathan Tella,PD,27,Nigéria,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Christian Kofane,CA,20,Camarões,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Ndjicoura Bomba,CA*,18,Mali,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Patrik Schick,CA,30,Tchéquia,Falta no jogo
Bundesliga,Bayer 04 Leverkusen,não,Victor Boniface,CA,26,Nigéria,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Daniel Batz,GOL,35,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Jan Jakob Olschowsky,GOL,25,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Moritz Nicolas,GOL,29,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Tobias Sippel,GOL,38,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,David Herold,ZAG*,23,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Fabio Chiarodia,ZAG,21,Itália,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Jan Leszczyński,ZAG,19,Polônia,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Kevin Diks,ZAG,30,Indonesia,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Ko Itakura,ZAG,29,Japão,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Daiki Hashioka,LD,27,Japão,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Joseph Scally,LD,24,Estados Unidos,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Lukas Ullrich,LE,22,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Yukhym Konoplya,LD,27,Ucrânia,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Philipp Sander,VOL,28,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Zento Uno,VOL,23,Japão,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Enzo Leopold,MC*,26,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Florian Neuhaus,MC,29,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Jens Castrop,MC,23,Coreia do Sul,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Mathieu Nguefack,MC*,18,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Fritz Fleck,MEI,19,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Kevin Stöger,MEI,33,Áustria,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Wael Mohya,MEI,18,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Franck Honorat,PD,30,França,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Hugo Bolin,PE,23,Suécia,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Nicolas Kühn,PD,26,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Robin Hack,PE,28,Alemanha,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Iaia Danfa,CA*,19,Guinea-Bissau,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Isac Lidberg,CA,28,Suécia,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Shuto Machino,CA*,24,Japão,Falta no jogo
Bundesliga,Borussia Mönchengladbach,sim,Tim Kleindienst,CA,31,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Alexander Schwolow,GOL,34,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Maximilian Kinzig,GOL*,23,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Robin Zentner,GOL,32,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Danny da Costa,ZAG,33,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Dominik Kohr,ZAG,32,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Fabio Gruber,ZAG,24,Peru,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Kacper Potulski,ZAG,19,Polônia,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Rael Nakuzola,ZAG*,19,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Stefan Bell,ZAG,35,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Stefan Posch,ZAG,29,Áustria,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Anthony Caci,LD,29,França,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Philipp Mwene,LE,32,Áustria,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Silvan Widmer,LD,33,Suíça,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Eric Martel,VOL,24,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Kaishu Sano,VOL,26,Japão,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Lennart Maloney,VOL,27,Estados Unidos,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Sota Kawasaki,VOL,25,Japão,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Nadiem Amiri,MC,30,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Otto Ruoppi,MC*,23,Finlândia,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Lee Jaesung,MEI,34,Coreia do Sul,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Paul Nebel,MEI,24,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Sheraldo Becker,PE,31,Suriname,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Alynho Haidara,CA*,18,Costa do Marfim,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Benedict Hollerbach,CA,25,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Phillip Tietz,CA,29,Alemanha,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Ransford Königsdörffer,CA,25,Gana,Falta no jogo
Bundesliga,1. FSV Mainz 05,sim,Silas Wamangituka,CA*,27,DR Congo,Falta no jogo
Bundesliga,RB Leipzig,não,Leopold Zingerle,GOL,32,Alemanha,Falta no jogo
Bundesliga,RB Leipzig,não,Maarten Vandevoordt,GOL,24,Bélgica,Falta no jogo
Bundesliga,RB Leipzig,não,Ørjan Nyland,GOL,36,Noruega,Falta no jogo
Bundesliga,RB Leipzig,não,Abdoul Koné,ZAG,21,França,Falta no jogo
Bundesliga,RB Leipzig,não,Castello Lukeba,ZAG,24,França,Falta no jogo
Bundesliga,RB Leipzig,não,Lukas Klostermann,ZAG,30,Alemanha,Falta no jogo
Bundesliga,RB Leipzig,não,Maxime Estève,ZAG,24,França,Falta no jogo
Bundesliga,RB Leipzig,não,Willi Orban,ZAG,34,Hungria,Falta no jogo
Bundesliga,RB Leipzig,não,Benjamin Henrichs,LD,29,Alemanha,Falta no jogo
Bundesliga,RB Leipzig,não,David Raum,LE,28,Alemanha,Falta no jogo
Bundesliga,RB Leipzig,não,Max Finkgräfe,LE,22,Alemanha,Falta no jogo
Bundesliga,RB Leipzig,não,Ridle Baku,LD,28,Alemanha,Falta no jogo
Bundesliga,RB Leipzig,não,Benno Kaltefleiter,VOL,18,Alemanha,Falta no jogo
Bundesliga,RB Leipzig,não,Nicolas  Seiwald,VOL,25,Áustria,Falta no jogo
Bundesliga,RB Leipzig,não,Assan Ouédraogo,MC,20,Alemanha,Falta no jogo
Bundesliga,RB Leipzig,não,Ezechiel Banzuzi,MC,21,Holanda,Falta no jogo
Bundesliga,RB Leipzig,não,Neil El Aynaoui,MC,25,Marrocos,Falta no jogo
Bundesliga,RB Leipzig,não,Rocco Reitz,MC,24,Alemanha,Falta no jogo
Bundesliga,RB Leipzig,não,Andrija Maksimović,MEI,19,Sérvia,Falta no jogo
Bundesliga,RB Leipzig,não,Brajan Gruda,MEI,22,Alemanha,Falta no jogo
Bundesliga,RB Leipzig,não,Christoph Baumgartner,MEI,27,Áustria,Falta no jogo
Bundesliga,RB Leipzig,não,Viggo Gebel,MEI,19,Alemanha,Falta no jogo
Bundesliga,RB Leipzig,não,Antonio Nusa,PE,21,Noruega,Falta no jogo
Bundesliga,RB Leipzig,não,Johan Bakayoko,PD,23,Bélgica,Falta no jogo
Bundesliga,RB Leipzig,não,Tidiam Gomis,PE,20,França,Falta no jogo
Bundesliga,RB Leipzig,não,Christopher Nkunku,CA,29,França,Falta no jogo
Bundesliga,RB Leipzig,não,Marc Guiu,CA,20,Espanha,Falta no jogo
Bundesliga,RB Leipzig,não,Romulo Cruz,CA,24,Brasil,Falta no jogo
Bundesliga,RB Leipzig,não,Samba Konaté,CA,17,França,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Florian Pruhs,GOL*,20,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Markus Schubert,GOL*,28,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Nahuel Noll,GOL*,23,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Felix Götze,ZAG*,28,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Jano ter Horst,ZAG*,24,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Jonah Sticker,ZAG*,22,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Marcel Hoffmeier,ZAG*,27,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Mattes Hansen,ZAG*,22,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Nyamekye Awortwie-Grant,ZAG*,26,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Tjark Scheller,ZAG*,24,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Tristan Zobel,ZAG*,23,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Clemens Lippmann,MC*,20,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Laurin Curda,MC*,25,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Laurin Ulrich,MC*,21,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Luka Đurić,MC,23,Bosnia-Herzegovina,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Niklas Mohr,MC*,22,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Raphael Obermair,MC*,30,Philippines,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Ruben Müller,MC*,21,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Santiago Castaneda,MC*,22,Estados Unidos,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Sebastian Klaas,MC*,28,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Timur Gayret,MC*,28,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Tom Baack,MC*,27,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Deniz Zeitler,PE,20,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Gabriel Vidovic,PE,23,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Rayan Philippe,PD,26,França,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Albert Millgramm,CA*,22,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Lasse Eickel,CA*,18,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Marvin Pieringer,CA,27,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Oliver Batista-Meier,CA*,25,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Stefano Marino,CA*,22,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Steffen Tigges,CA*,28,Alemanha,Falta no jogo
Bundesliga,SC Paderborn 07,sim,Sven Michel,CA*,36,Alemanha,Falta no jogo
Bundesliga,FC Schalke 04,sim,Johannes Siebeking,GOL*,20,Alemanha,Falta no jogo
Bundesliga,FC Schalke 04,sim,Kevin Müller,GOL,35,Alemanha,Falta no jogo
Bundesliga,FC Schalke 04,sim,Loris Karius,GOL*,33,Alemanha,Falta no jogo
Bundesliga,FC Schalke 04,sim,Adrian Gantenbein,ZAG*,25,Suíça,Falta no jogo
Bundesliga,FC Schalke 04,sim,Hasan Kuruçay,ZAG,29,Turquia,Falta no jogo
Bundesliga,FC Schalke 04,sim,Maximilian Wöber,ZAG,28,Áustria,Falta no jogo
Bundesliga,FC Schalke 04,sim,Mertcan Ayhan,ZAG*,20,Turquia,Falta no jogo
Bundesliga,FC Schalke 04,sim,Nikola Katić,ZAG,30,Bosnia-Herzegovina,Falta no jogo
Bundesliga,FC Schalke 04,sim,Timo Becker,ZAG,29,Alemanha,Falta no jogo
Bundesliga,FC Schalke 04,sim,Vitalie Becker,ZAG*,21,Alemanha,Falta no jogo
Bundesliga,FC Schalke 04,sim,Robin Gosens,LE,32,Alemanha,Falta no jogo
Bundesliga,FC Schalke 04,sim,Dejan Ljubicic,VOL,29,Áustria,Falta no jogo
Bundesliga,FC Schalke 04,sim,Satoshi Tanaka,VOL,24,Japão,Falta no jogo
Bundesliga,FC Schalke 04,sim,Emil Højlund,MC,21,Dinamarca,Falta no jogo
Bundesliga,FC Schalke 04,sim,Janik Bachmann,MC*,30,Alemanha,Falta no jogo
Bundesliga,FC Schalke 04,sim,Kenan Karaman,MC*,32,Turquia,Falta no jogo
Bundesliga,FC Schalke 04,sim,Luca Vozar,MC*,19,Alemanha,Falta no jogo
Bundesliga,FC Schalke 04,sim,Ron Schallenberg,MC*,28,Alemanha,Falta no jogo
Bundesliga,FC Schalke 04,sim,Soufiane El-Faouzi,MC*,24,Alemanha,Falta no jogo
Bundesliga,FC Schalke 04,sim,Adil Aouchiche,MEI,24,Argélia,Falta no jogo
Bundesliga,FC Schalke 04,sim,Dina Ebimbe,PD,26,Camarões,Falta no jogo
Bundesliga,FC Schalke 04,sim,Finn Porath,PD,29,Alemanha,Falta no jogo
Bundesliga,FC Schalke 04,sim,Bryan Lasme,CA*,28,França,Falta no jogo
Bundesliga,FC Schalke 04,sim,Chikwubuike Adamu,CA,25,Nigéria,Falta no jogo
Bundesliga,FC Schalke 04,sim,Edin Džeko,CA,40,Bosnia-Herzegovina,Falta no jogo
Bundesliga,FC Schalke 04,sim,Hwang Heechan,CA,30,Coreia do Sul,Falta no jogo
Bundesliga,FC Schalke 04,sim,Moussa Sylla,CA*,27,Mali,Falta no jogo
Bundesliga,VfB Stuttgart,não,Dennis Seimen,GOL,21,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Fabian Bredlow,GOL,31,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Marius Funk,GOL*,30,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Stefan Drljača,GOL,27,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Ameen Al Dakhil,ZAG,24,Bélgica,Falta no jogo
Bundesliga,VfB Stuttgart,não,Dan-Axel Zagadou,ZAG,27,França,Falta no jogo
Bundesliga,VfB Stuttgart,não,Finn Jeltsch,ZAG,20,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Julian Chabot,ZAG,28,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Luca Jaquez,ZAG,23,Suíça,Falta no jogo
Bundesliga,VfB Stuttgart,não,Ramon Hendriks,ZAG,25,Holanda,Falta no jogo
Bundesliga,VfB Stuttgart,não,Josha Vagnoman,LD,26,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Leonidas Stergiou,LD,24,Suíça,Falta no jogo
Bundesliga,VfB Stuttgart,não,Lorenz Assignon,LD,26,França,Falta no jogo
Bundesliga,VfB Stuttgart,não,Maximilian Mittelstädt,LE,29,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Angelo Stiller,VOL,25,Alemanha,Já no jogo
Bundesliga,VfB Stuttgart,não,Atakan Karazor,VOL,30,Turquia,Falta no jogo
Bundesliga,VfB Stuttgart,não,Bilal El Khannouss,MC*,21,Marrocos,Falta no jogo
Bundesliga,VfB Stuttgart,não,Ertugrul Yigit,MC*,17,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Grischa Prömel,MC,31,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Nikolas Nartey,MC,26,Dinamarca,Falta no jogo
Bundesliga,VfB Stuttgart,não,Yanik Spalt,MC,19,Áustria,Falta no jogo
Bundesliga,VfB Stuttgart,não,Chris Führich,PE,28,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Jamie Leweling,PD,25,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Jarzinho Malanga,PE,20,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Justin Diehl,PE,22,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Leo Sauer,PE,21,Eslováquia,Falta no jogo
Bundesliga,VfB Stuttgart,não,Tiago Tomás,PD,24,Portugal,Falta no jogo
Bundesliga,VfB Stuttgart,não,Deniz Undav,CA,30,Alemanha,Já no jogo
Bundesliga,VfB Stuttgart,não,Dzenan Pejcinovic,CA,21,Alemanha,Falta no jogo
Bundesliga,VfB Stuttgart,não,Ermedin Demirovic,CA,28,Bosnia-Herzegovina,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Carl Klaus,GOL,32,Alemanha,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Frederik Rønnow,GOL,34,Dinamarca,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Matheo Raab,GOL,28,Alemanha,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Andrik Markgraf,ZAG*,20,Alemanha,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Leopold Querfeld,ZAG,23,Áustria,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Marvin Friedrich,ZAG,31,Alemanha,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Ohis Uduokhai,ZAG,29,Alemanha,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Stanley N'Soki,ZAG,27,França,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Zeno Van Den Bosch,ZAG,23,Bélgica,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Christopher Trimmel,LD,39,Áustria,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Derrick Köhn,LE,27,Gana,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Josip Juranović,LD,31,Croácia,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Tom Rothe,LE,22,Alemanha,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Aljoscha Kemlein,VOL,22,Alemanha,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Rani Khedira,VOL,32,Tunísia,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,András Schafer,MC,27,Hungria,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Janik Haberer,MC,32,Alemanha,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Michel Aebischer,MC,29,Suíça,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Jeong Wooyeong,MEI,27,Coreia do Sul,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Kastriot Imeri,PE,26,Suíça,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Linus Güther,PE,16,Alemanha,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Livan Burcu,PE,22,Turquia,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Robert Skov,PE,30,Dinamarca,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Andrej Ilic,CA,26,Sérvia,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Emmanuel Latte Lath,CA,27,Costa do Marfim,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Julien Friedrich,CA*,20,Alemanha,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Marin Ljubicic,CA,24,Croácia,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Mekhi Gray,CA*,19,Jamaica,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Oliver Burke,CA,29,Escócia,Falta no jogo
Bundesliga,1. FC Union Berlin,sim,Tim Skarke,CA,30,Alemanha,Falta no jogo
Ligue 1,Angers SCO,sim,Anthony Lopes,GOL,36,Portugal,Falta no jogo
Ligue 1,Angers SCO,sim,Melvin Zinga,GOL,24,França,Falta no jogo
Ligue 1,Angers SCO,sim,Oumar Pona,GOL,20,Mali,Falta no jogo
Ligue 1,Angers SCO,sim,Emmanuel Biumla,ZAG,21,França,Falta no jogo
Ligue 1,Angers SCO,sim,Jordan Lefort,ZAG,33,França,Falta no jogo
Ligue 1,Angers SCO,sim,Joseph Kalulu,ZAG*,22,França,Falta no jogo
Ligue 1,Angers SCO,sim,Ousman Camara,ZAG,23,França,Falta no jogo
Ligue 1,Angers SCO,sim,Carlens Arcus,LD,30,Haiti,Falta no jogo
Ligue 1,Angers SCO,sim,Lilian Rao-Lisoa,LD,26,França,Falta no jogo
Ligue 1,Angers SCO,sim,Marius Louãr,LD,19,França,Falta no jogo
Ligue 1,Angers SCO,sim,Bané Diatta,VOL,18,França,Falta no jogo
Ligue 1,Angers SCO,sim,Branco van den Boomen,MC,31,Holanda,Falta no jogo
Ligue 1,Angers SCO,sim,Haris Belkebla,MC,32,Argélia,Falta no jogo
Ligue 1,Angers SCO,sim,Ianis Sacko,MC*,17,Mali,Falta no jogo
Ligue 1,Angers SCO,sim,Mamadou Diallo,MC*,16,França,Falta no jogo
Ligue 1,Angers SCO,sim,Yassin Belkhdim,MC,24,Marrocos,Falta no jogo
Ligue 1,Angers SCO,sim,Louis Mouton,MEI,24,França,Falta no jogo
Ligue 1,Angers SCO,sim,Amine Sbaï,PE,26,França,Falta no jogo
Ligue 1,Angers SCO,sim,Anthony Bermont,PE,21,França,Falta no jogo
Ligue 1,Angers SCO,sim,Harouna Djibirin,PD,20,Camarões,Falta no jogo
Ligue 1,Angers SCO,sim,Jim Allevinah,PD,31,Gabon,Falta no jogo
Ligue 1,Angers SCO,sim,Amine El Ouazzani,CA,25,França,Falta no jogo
Ligue 1,Angers SCO,sim,Mamadou Usman Simbakoli,CA*,25,Central African Republic,Falta no jogo
Ligue 1,Angers SCO,sim,Prosper Peter,CA,19,Nigéria,Falta no jogo
Ligue 1,AJ Auxerre,sim,Louis Mezerette,GOL,20,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Mamadou Diop,GOL*,26,Mauritania,Falta no jogo
Ligue 1,AJ Auxerre,sim,Paul Nardi,GOL*,32,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Alvin Petit Dol,ZAG,20,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Axel Tuanzebe,ZAG,29,Congo DR,Falta no jogo
Ligue 1,AJ Auxerre,sim,Bryan Okoh,ZAG,23,Suíça,Falta no jogo
Ligue 1,AJ Auxerre,sim,Christ Makosso,ZAG*,22,Congo,Falta no jogo
Ligue 1,AJ Auxerre,sim,Clement Akpa,ZAG,25,Costa do Marfim,Falta no jogo
Ligue 1,AJ Auxerre,sim,Elikya Legros,ZAG,18,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Francisco Sierralta,ZAG,29,Chile,Falta no jogo
Ligue 1,AJ Auxerre,sim,Sinaly Diomandé,ZAG,25,Costa do Marfim,Falta no jogo
Ligue 1,AJ Auxerre,sim,Telli Siwe,ZAG,22,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Fredrik Oppegard,LE,24,Noruega,Falta no jogo
Ligue 1,AJ Auxerre,sim,Lamine Sy,LD,24,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Marvin Senaya,LD,25,Gana,Falta no jogo
Ligue 1,AJ Auxerre,sim,Sekou Fofana,LE,23,Costa do Marfim,Falta no jogo
Ligue 1,AJ Auxerre,sim,Arthur Piedfort,VOL,21,Bélgica,Falta no jogo
Ligue 1,AJ Auxerre,sim,Assane Dioussé,VOL,29,Senegal,Falta no jogo
Ligue 1,AJ Auxerre,sim,Lamfia Dioubaté,VOL,19,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Pierre Ekwah,VOL,24,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Kevin Danois,MC,22,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Naouirou Ahamada,MC,24,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Tidiane Devernois,MC,19,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Youssef Khoudda,MC*,19,Marrocos,Falta no jogo
Ligue 1,AJ Auxerre,sim,Romain Faivre,MEI,28,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Aristide Zossou,PE,21,Costa do Marfim,Falta no jogo
Ligue 1,AJ Auxerre,sim,Daniel Namaso,PE,26,Camarões,Falta no jogo
Ligue 1,AJ Auxerre,sim,Eros Maddy,PD,25,Holanda,Falta no jogo
Ligue 1,AJ Auxerre,sim,Josué Casimir,PD,25,Haiti,Falta no jogo
Ligue 1,AJ Auxerre,sim,Lasso Coulibaly,PD,24,Costa do Marfim,Falta no jogo
Ligue 1,AJ Auxerre,sim,Cameron Archer,CA*,25,Inglaterra,Falta no jogo
Ligue 1,AJ Auxerre,sim,Rayan Mandengue,CA*,20,Camarões,Falta no jogo
Ligue 1,AJ Auxerre,sim,Rémy Labeau Lascary,CA,23,Guadeloupe,Falta no jogo
Ligue 1,AJ Auxerre,sim,Ryan Rodin,CA,20,França,Falta no jogo
Ligue 1,AJ Auxerre,sim,Xiangxin Wei,CA*,18,China PR,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Egil Selvik,GOL,29,Noruega,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Mathieu Patouillet,GOL,22,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Romain Cagnon,GOL*,29,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Brendan Chardonnet,ZAG,32,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Gautier Lloris,ZAG,31,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Raphaël Le Guen,ZAG,20,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Bradley Locko,LE,24,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Justin Bourgault,LE,21,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Kenny Lala,LD,35,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Luc Zogbe,LD,21,Costa do Marfim,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Hamidou Makalou,VOL,20,Mali,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Joris Chotard,VOL,25,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Mamady Diambou,VOL,24,Mali,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Enzo Monchatre,MC*,18,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Hugo Magnetti,MC,28,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Joseph Nonge,MC,21,Bélgica,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Lucas Tousart,MC,29,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Kamory Doumbia,MEI,23,Mali,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Axel Camblan,PD,23,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Noah Edjouma,PD,21,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Pathé Mboup,PE,23,Senegal,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Ludovic Ajorque,CA,32,França,Falta no jogo
Ligue 1,Stade Brestois 29,sim,Mama Baldé,CA,31,Guinea-Bissau,Falta no jogo
Ligue 1,Le Havre AC,sim,Gauthier Gallon,GOL,33,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Lionel Mpasi,GOL,32,Congo DR,Falta no jogo
Ligue 1,Le Havre AC,sim,Paul Argney,GOL,20,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Ahmed Touba,ZAG*,27,Argélia,Falta no jogo
Ligue 1,Le Havre AC,sim,Ayumu Seko,ZAG,26,Japão,Falta no jogo
Ligue 1,Le Havre AC,sim,Stephan Zagadou,ZAG,18,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Vincent Sasso,ZAG*,35,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Elias Jelert Kristensen,LD,23,Dinamarca,Falta no jogo
Ligue 1,Le Havre AC,sim,Enzo Koffi,LE,20,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Timothee Pembele,LD,24,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Daren Mosengo,VOL,20,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Junior Mwanga,VOL,23,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Amir Richardson,MC,24,Marrocos,Falta no jogo
Ligue 1,Le Havre AC,sim,Bocar Wade,MC*,18,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Ebroni Gnoan,MC*,21,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Guy Zohouri,MC,19,Costa do Marfim,Falta no jogo
Ligue 1,Le Havre AC,sim,Hakim Dongopandji,MC*,19,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Kaito Mizuta,MC*,26,Japão,Falta no jogo
Ligue 1,Le Havre AC,sim,Rassoul N'Diaye,MC,25,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Simon Ebonog,MC,22,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Ismail Bouneb,MEI,20,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Felix Mambimbi,PE,25,Suíça,Falta no jogo
Ligue 1,Le Havre AC,sim,Andy Logbo,CA,22,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Joan Tincres,CA,20,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Josh Maja,CA*,28,Nigéria,Falta no jogo
Ligue 1,Le Havre AC,sim,Mbwana Samatta,CA*,34,Tanzania,Falta no jogo
Ligue 1,Le Havre AC,sim,Rayan Fofana,CA,20,França,Falta no jogo
Ligue 1,Le Havre AC,sim,Sota Nakamura,CA,24,Japão,Falta no jogo
Ligue 1,Le Mans FC,sim,Augustin Delbecque,GOL*,24,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Ewan Hatfout,GOL*,26,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Nicolas Kocik,GOL*,28,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Harold Voyer,ZAG*,29,Martinique,Falta no jogo
Ligue 1,Le Mans FC,sim,Lucas Buadés,ZAG*,29,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Lucas Calodat,ZAG*,24,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Noa Boisse,ZAG*,20,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Raúl Torrente,ZAG,25,Espanha,Falta no jogo
Ligue 1,Le Mans FC,sim,Rayan Bamba,ZAG*,22,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Samuel Yohou,ZAG*,35,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Théo Eyoum,ZAG*,24,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Djibril Sidibé,LD,34,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Yasser Larouci,LE,25,Argélia,Falta no jogo
Ligue 1,Le Mans FC,sim,Lucas Bretelle,VOL,24,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Adil Bourabaa,MC*,21,Argélia,Falta no jogo
Ligue 1,Le Mans FC,sim,Adnane Kharroubi,MC*,20,Marrocos,Falta no jogo
Ligue 1,Le Mans FC,sim,Alexandre Lauray,MC*,29,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Edwin Quarshie,MC*,31,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Jean Vercruysse,MC*,26,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Lenny Videira,MC*,20,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Martin Rossignol,MC*,23,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Milan Robin,MC*,27,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Bilal Brahimi,PD,26,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Antoine Rabillard,CA*,31,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Dame Guèye,CA*,31,Senegal,Falta no jogo
Ligue 1,Le Mans FC,sim,Enzo Vagner,CA,20,Brasil,Falta no jogo
Ligue 1,Le Mans FC,sim,Erwan Colas,CA*,29,França,Falta no jogo
Ligue 1,Le Mans FC,sim,Habib Diallo,CA,31,Senegal,Falta no jogo
Ligue 1,Le Mans FC,sim,Louis Mafouta,CA*,32,Central African Republic,Falta no jogo
Ligue 1,Le Mans FC,sim,William Harhouz,CA*,27,França,Falta no jogo
Ligue 1,LOSC Lille,não,Arnaud Bodart,GOL,28,Bélgica,Falta no jogo
Ligue 1,LOSC Lille,não,Berke Özer,GOL,26,Turquia,Falta no jogo
Ligue 1,LOSC Lille,não,Orlando Gill,GOL,26,Paraguai,Falta no jogo
Ligue 1,LOSC Lille,não,Alexsandro Ribeiro,ZAG,27,Brasil,Falta no jogo
Ligue 1,LOSC Lille,não,Isaac Cossier,ZAG,20,França,Falta no jogo
Ligue 1,LOSC Lille,não,Nathan Ngoy,ZAG,23,Bélgica,Falta no jogo
Ligue 1,LOSC Lille,não,Nianzou Kouassi,ZAG,24,França,Falta no jogo
Ligue 1,LOSC Lille,não,Calvin Verdonk,LE,29,Indonesia,Falta no jogo
Ligue 1,LOSC Lille,não,Loun Srdanovic,LD,20,Suíça,Falta no jogo
Ligue 1,LOSC Lille,não,Romain Perraud,LE,29,França,Falta no jogo
Ligue 1,LOSC Lille,não,Tiago Santos,LD,24,Portugal,Falta no jogo
Ligue 1,LOSC Lille,não,Benjamin André,VOL,36,França,Falta no jogo
Ligue 1,LOSC Lille,não,Nabil Bentaleb,VOL,32,Argélia,Falta no jogo
Ligue 1,LOSC Lille,não,Ngal'ayel Mukau,VOL,22,Congo DR,Falta no jogo
Ligue 1,LOSC Lille,não,Maurits Kjærgaard,MC,23,Dinamarca,Falta no jogo
Ligue 1,LOSC Lille,não,Yéli Traoré,MC*,19,França,Falta no jogo
Ligue 1,LOSC Lille,não,Hákon Arnar Haraldsson,MEI,23,Islândia,Falta no jogo
Ligue 1,LOSC Lille,não,Basar Onal,PE,22,Turquia,Falta no jogo
Ligue 1,LOSC Lille,não,Dilane Bakwa,PD,24,França,Falta no jogo
Ligue 1,LOSC Lille,não,Ethan Mbappé,PD,20,França,Falta no jogo
Ligue 1,LOSC Lille,não,Gaëtan Perrin,PD,30,França,Falta no jogo
Ligue 1,LOSC Lille,não,Osame Sahraoui,PE,25,Marrocos,Falta no jogo
Ligue 1,LOSC Lille,não,Soriba Diaoune,PE,19,França,Falta no jogo
Ligue 1,LOSC Lille,não,Tiago Fonseca Morais,PE,23,Portugal,Falta no jogo
Ligue 1,LOSC Lille,não,Ayase Ueda,CA,28,Japão,Falta no jogo
Ligue 1,LOSC Lille,não,Hamza Igamane,CA,24,Marrocos,Falta no jogo
Ligue 1,LOSC Lille,não,Mohamed Bayo,CA*,33,Guiné,Falta no jogo
Ligue 1,LOSC Lille,não,Olivier Giroud,CA,40,França,Falta no jogo
Ligue 1,FC Lorient,sim,Benjamin Leroy,GOL,37,França,Falta no jogo
Ligue 1,FC Lorient,sim,Bingourou Kamara,GOL,30,Senegal,Falta no jogo
Ligue 1,FC Lorient,sim,Yvon Mvogo,GOL,32,Suíça,Falta no jogo
Ligue 1,FC Lorient,sim,Alec Georgen,ZAG*,28,França,Falta no jogo
Ligue 1,FC Lorient,sim,Formose Mendy,ZAG,25,Senegal,Falta no jogo
Ligue 1,FC Lorient,sim,Kan Guy Arsène Kouassi,ZAG*,22,Burkina Faso,Falta no jogo
Ligue 1,FC Lorient,sim,Montassar Talbi,ZAG,28,Tunísia,Falta no jogo
Ligue 1,FC Lorient,sim,Nathaniel Adjei,ZAG,24,Gana,Falta no jogo
Ligue 1,FC Lorient,sim,Nosa Edward Obaretin,ZAG*,23,Itália,Falta no jogo
Ligue 1,FC Lorient,sim,Souleymane Isaak Toure,ZAG,23,França,Falta no jogo
Ligue 1,FC Lorient,sim,Dembo Sylla,LD,24,Guiné,Falta no jogo
Ligue 1,FC Lorient,sim,Srđan Kuzmić,LE,22,Eslovênia,Falta no jogo
Ligue 1,FC Lorient,sim,Arthur Ebong,MC,22,Camarões,Falta no jogo
Ligue 1,FC Lorient,sim,Noah Cadiou,MC,28,França,Falta no jogo
Ligue 1,FC Lorient,sim,Noah Mbamba,MC,21,Bélgica,Falta no jogo
Ligue 1,FC Lorient,sim,Bandiougou Fadiga,MEI,25,França,Falta no jogo
Ligue 1,FC Lorient,sim,Gabin Bernardeau,MEI,20,França,Falta no jogo
Ligue 1,FC Lorient,sim,Jean-Victor Makengo,MEI,28,França,Falta no jogo
Ligue 1,FC Lorient,sim,Isak Jensen,PE,23,Dinamarca,Falta no jogo
Ligue 1,FC Lorient,sim,Panos Katseris,PD,25,Grécia,Falta no jogo
Ligue 1,FC Lorient,sim,Souleymane Faye,PD,23,Senegal,Falta no jogo
Ligue 1,FC Lorient,sim,Theo Le Bris,PD,24,França,Falta no jogo
Ligue 1,FC Lorient,sim,Aiyegun Tosin,CA,28,Benin,Falta no jogo
Ligue 1,FC Lorient,sim,Ibrahima Baldé,CA*,23,França,Falta no jogo
Ligue 1,FC Lorient,sim,Mohamed Bamba,CA,25,Costa do Marfim,Falta no jogo
Ligue 1,Olympique de Marseille,não,Jeffrey De Lange,GOL,28,Holanda,Falta no jogo
Ligue 1,Olympique de Marseille,não,Jelle Van Neck,GOL,22,Bélgica,Falta no jogo
Ligue 1,Olympique de Marseille,não,Théo Vermot,GOL,29,França,Falta no jogo
Ligue 1,Olympique de Marseille,não,Bamo Meité,ZAG*,25,Costa do Marfim,Falta no jogo
Ligue 1,Olympique de Marseille,não,CJ Egan-Riley,ZAG,23,Inglaterra,Falta no jogo
Ligue 1,Olympique de Marseille,não,Derek Cornelius,ZAG,29,Canadá,Falta no jogo
Ligue 1,Olympique de Marseille,não,Nayef Aguerd,ZAG,30,Marrocos,Falta no jogo
Ligue 1,Olympique de Marseille,não,Emerson,LE,32,Itália,Falta no jogo
Ligue 1,Olympique de Marseille,não,Ulisses Garcia,LE,30,Suíça,Falta no jogo
Ligue 1,Olympique de Marseille,não,Geoffrey Kondogbia,VOL,33,Central African Republic,Falta no jogo
Ligue 1,Olympique de Marseille,não,Pierre Emile Højbjerg,VOL,31,Dinamarca,Já no jogo
Ligue 1,Olympique de Marseille,não,Tochukwu Nadi,VOL,23,Nigéria,Falta no jogo
Ligue 1,Olympique de Marseille,não,Ibrahim Gomis,MC*,21,Marrocos,Falta no jogo
Ligue 1,Olympique de Marseille,não,Angel Gomes,MEI,26,Inglaterra,No jogo está no LOSC Lille: mover
Ligue 1,Olympique de Marseille,não,Himad Abdelli,MEI,27,Argélia,Falta no jogo
Ligue 1,Olympique de Marseille,não,Amine Harit,PE,29,Marrocos,Falta no jogo
Ligue 1,Olympique de Marseille,não,Igor Paixão,PE,26,Brasil,Falta no jogo
Ligue 1,Olympique de Marseille,não,Keyliane Abdallah,PD,20,França,Falta no jogo
Ligue 1,Olympique de Marseille,não,Tadjidine M'Madi,PE,19,França,Falta no jogo
Ligue 1,Olympique de Marseille,não,Tim Weah,PD,26,Estados Unidos,Falta no jogo
Ligue 1,Olympique de Marseille,não,Amine Gouiri,CA,26,Argélia,Falta no jogo
Ligue 1,Olympique de Marseille,não,Faris Moumbagna,CA,26,Camarões,Falta no jogo
Ligue 1,Olympique de Marseille,não,Neal Maupay,CA,30,França,Falta no jogo
Ligue 1,AS Monaco,não,Lukáš Hrádecký,GOL,37,Finlândia,Falta no jogo
Ligue 1,AS Monaco,não,Philipp Köhn,GOL,28,Suíça,Falta no jogo
Ligue 1,AS Monaco,não,Yann Lienard,GOL,23,França,Falta no jogo
Ligue 1,AS Monaco,não,Christian Mawissa,ZAG,21,França,Falta no jogo
Ligue 1,AS Monaco,não,Eric Dier,ZAG,32,Inglaterra,Falta no jogo
Ligue 1,AS Monaco,não,Mohammed Salisu,ZAG,27,Gana,Falta no jogo
Ligue 1,AS Monaco,não,Sadibou Sané,ZAG,22,Senegal,Falta no jogo
Ligue 1,AS Monaco,não,Thilo Kehrer,ZAG,30,Alemanha,Falta no jogo
Ligue 1,AS Monaco,não,Flávio Nazinho,LE,23,Portugal,Falta no jogo
Ligue 1,AS Monaco,não,Jordan Teze,LD,27,Holanda,Falta no jogo
Ligue 1,AS Monaco,não,Vanderson,LD,25,Brasil,Já no jogo
Ligue 1,AS Monaco,não,Denis Zakaria,VOL,30,Suíça,Já no jogo
Ligue 1,AS Monaco,não,Samuel Nibombe,VOL,19,Bélgica,Falta no jogo
Ligue 1,AS Monaco,não,Edan Diop,MC,22,França,Falta no jogo
Ligue 1,AS Monaco,não,Ilies Belmokhtar,MC*,18,Marrocos,Falta no jogo
Ligue 1,AS Monaco,não,Lamine Camara,MC,22,Senegal,Falta no jogo
Ligue 1,AS Monaco,não,Mamadou Coulibaly,MC,22,França,Falta no jogo
Ligue 1,AS Monaco,não,Pape Cabral,MC*,19,França,Falta no jogo
Ligue 1,AS Monaco,não,Aleksandr Golovin,MEI,30,Rússia,Já no jogo
Ligue 1,AS Monaco,não,Stanis Idumbo-Muzambo,MEI,21,Bélgica,Falta no jogo
Ligue 1,AS Monaco,não,Ansu Fati,PE,24,Espanha,Falta no jogo
Ligue 1,AS Monaco,não,Takumi Minamino,PE,31,Japão,Falta no jogo
Ligue 1,AS Monaco,não,Folarin Balogun,CA,25,Estados Unidos,Falta no jogo
Ligue 1,AS Monaco,não,Mathys Detourbet,CA*,19,França,Falta no jogo
Ligue 1,AS Monaco,não,Matthis Abline,CA,23,França,Falta no jogo
Ligue 1,AS Monaco,não,Mika Biereth,CA,23,Dinamarca,Falta no jogo
Ligue 1,AS Monaco,não,Paris Brunner,CA,20,Alemanha,Falta no jogo
Ligue 1,OGC Nice,não,Teddy Boulhendi,GOL,25,França,Falta no jogo
Ligue 1,OGC Nice,não,Yehvann Diouf,GOL,27,Senegal,Falta no jogo
Ligue 1,OGC Nice,não,Antoine Mendy,ZAG,22,Senegal,Falta no jogo
Ligue 1,OGC Nice,não,Brad Mantsounga,ZAG,19,Congo,Falta no jogo
Ligue 1,OGC Nice,não,Mohamed Abdelmonem,ZAG,27,Egito,Falta no jogo
Ligue 1,OGC Nice,não,Moise Bombito,ZAG,26,Canadá,Falta no jogo
Ligue 1,OGC Nice,não,Youssouf Ndayishimiye,ZAG,28,Burundi,Falta no jogo
Ligue 1,OGC Nice,não,Ali El Abdi,LE,33,Tunísia,Falta no jogo
Ligue 1,OGC Nice,não,Everton,LD,31,Brasil,Falta no jogo
Ligue 1,OGC Nice,não,Hamza Koutoune,LD,20,Marrocos,Falta no jogo
Ligue 1,OGC Nice,não,Jonathan Clauss,LD,34,França,Falta no jogo
Ligue 1,OGC Nice,não,Niels Nkounkou,LE,26,França,Falta no jogo
Ligue 1,OGC Nice,não,Axel Witsel,VOL,37,Bélgica,Falta no jogo
Ligue 1,OGC Nice,não,Laurent Abergel,VOL,33,França,Falta no jogo
Ligue 1,OGC Nice,não,Salis Abdul Samed,VOL,26,Gana,Falta no jogo
Ligue 1,OGC Nice,não,Djibril Coulibaly,MC,18,França,Falta no jogo
Ligue 1,OGC Nice,não,Hicham Boudaoui,MC,27,Argélia,Falta no jogo
Ligue 1,OGC Nice,não,Issiaga Camara,MC,21,Guiné,Falta no jogo
Ligue 1,OGC Nice,não,Morgan Sanson,MC,32,França,Falta no jogo
Ligue 1,OGC Nice,não,Nassim Laarej,MC*,17,França,Falta no jogo
Ligue 1,OGC Nice,não,Gauthier Hein,PD,30,França,Falta no jogo
Ligue 1,OGC Nice,não,Isak Jansson,PE,24,Suécia,Falta no jogo
Ligue 1,OGC Nice,não,Nathan N'Goumou,PD,26,Camarões,Falta no jogo
Ligue 1,OGC Nice,não,Sofiane Diop,PE,26,França,Falta no jogo
Ligue 1,OGC Nice,não,Mohammed Amoura,CA,26,Argélia,Falta no jogo
Ligue 1,OGC Nice,não,Sepe Elye Wahi,CA,23,Costa do Marfim,Falta no jogo
Ligue 1,OGC Nice,não,Victor Orakpo,CA,20,Nigéria,Falta no jogo
Ligue 1,OGC Nice,não,Zoumana Diallo,CA,21,França,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Dominik Greif,GOL,29,Eslováquia,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Justin Jose Bengui Joao,GOL,21,França,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Lassine Diarra,GOL,24,Mali,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Rémy Descamps,GOL,30,França,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Clinton Mata,ZAG,34,Angola,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Felix Bacher,ZAG,26,Áustria,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Moussa Niakhaté,ZAG,30,Senegal,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Noham Kamara,ZAG,19,França,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Ruben Kluivert,ZAG,25,Holanda,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Abner,LE,26,Brasil,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Mohamed Ouédraogo,LE,23,Burkina Faso,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Nicolás Tagliafico,LE,34,Argentina,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Zachary Athekame,LD,22,Suíça,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Mathys De Carvalho,VOL,21,Portugal,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Paul Akouokou,VOL,29,Costa do Marfim,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Tanner Tessmann,VOL,25,Estados Unidos,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Tyler Morton,VOL,24,Inglaterra,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Ángel García,MC*,18,França,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Cluver Sambi Mbungu,MC*,18,DR Congo,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Corentin Tolisso,MC,32,França,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Khalis Merah,MC,19,França,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Mads Bidstrup,MC,25,Dinamarca,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Noah Nartey,MEI,21,Dinamarca,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Pavel Šulc,MEI,26,Tchéquia,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Ernest Nuamah,PD,23,Gana,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Julien Duranville,PE,20,Bélgica,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Kaïl Boudache,PD,20,França,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Rémi Himbert,PE,18,França,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Alejandro Rodriguez,CA,18,Inglaterra,Falta no jogo
Ligue 1,Olympique Lyonnais,não,Loïs Openda,CA,26,Bélgica,No jogo está no RB Leipzig: mover
Ligue 1,Paris FC,sim,Kevin Trapp,GOL,36,Alemanha,No jogo está no Eintracht Frankfurt: mover
Ligue 1,Paris FC,sim,Obed Nkambadio,GOL,23,França,Falta no jogo
Ligue 1,Paris FC,sim,Diego Coppola,ZAG,23,Itália,Falta no jogo
Ligue 1,Paris FC,sim,Mamadou Mbow,ZAG,26,Senegal,Falta no jogo
Ligue 1,Paris FC,sim,Otávio,ZAG,24,Brasil,Falta no jogo
Ligue 1,Paris FC,sim,Samir Chergui,ZAG,27,Argélia,Falta no jogo
Ligue 1,Paris FC,sim,Yoan Kore,ZAG,22,França,Falta no jogo
Ligue 1,Paris FC,sim,Hamari Traoré,LD,34,Mali,Falta no jogo
Ligue 1,Paris FC,sim,Nhoa Sangui,LE,20,França,Falta no jogo
Ligue 1,Paris FC,sim,Thibault De Smet,LE,28,Bélgica,Falta no jogo
Ligue 1,Paris FC,sim,Adama Camara,VOL,30,França,Falta no jogo
Ligue 1,Paris FC,sim,Maxime López,VOL,29,França,Falta no jogo
Ligue 1,Paris FC,sim,Pierre Lees Melou,VOL,33,França,Falta no jogo
Ligue 1,Paris FC,sim,Ibrahim Meïté,MC*,22,França,Falta no jogo
Ligue 1,Paris FC,sim,Patrick Zabi,MC,20,Costa do Marfim,Falta no jogo
Ligue 1,Paris FC,sim,Rudy Matondo,MC,18,França,Falta no jogo
Ligue 1,Paris FC,sim,Vincent Marchetti,MC,29,França,Falta no jogo
Ligue 1,Paris FC,sim,Ilan Kebbal,PD,28,Argélia,Falta no jogo
Ligue 1,Paris FC,sim,Jonathan Ikoné,PD,28,França,Falta no jogo
Ligue 1,Paris FC,sim,Luca Koleosho,PD,22,Itália,Falta no jogo
Ligue 1,Paris FC,sim,Moses Simon,PE,31,Nigéria,Falta no jogo
Ligue 1,Paris FC,sim,Pablo Pagis,PE,24,França,Falta no jogo
Ligue 1,Paris FC,sim,Jean-Philippe Krasso,CA,29,Costa do Marfim,Falta no jogo
Ligue 1,Paris FC,sim,Lassine Sinayoko,CA,27,Mali,Falta no jogo
Ligue 1,Paris FC,sim,Omar Sissoko,CA*,20,França,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Lucas Chevalier,GOL,25,França,No jogo está no LOSC Lille: mover
Ligue 1,Paris Saint-Germain,não,Matvei Safonov,GOL,27,Rússia,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Illia Zabarnyi,ZAG,24,Ucrânia,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Lucas Beraldo,ZAG,23,Brasil,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Marquinhos,ZAG,32,Brasil,Já no jogo
Ligue 1,Paris Saint-Germain,não,William Pacho,ZAG,25,Equador,Já no jogo
Ligue 1,Paris Saint-Germain,não,Achraf Hakimi,LD,28,Marrocos,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Lucas Digne,LE,33,França,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Lucas Hernández,LE,30,França,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Nuno Mendes,LE,24,Portugal,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Vitinha,VOL,26,Portugal,Já no jogo
Ligue 1,Paris Saint-Germain,não,Adam Mouak,MC*,17,Marrocos,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Arthur Bar,MC*,16,França,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Fabián Ruiz,MC,30,Espanha,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Joao Neves,MC,22,Portugal,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Senny Mayulu,MC,20,França,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Warren Zaïre-Emery,MC,20,França,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Younes Idder,MC*,18,Marrocos,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Pedro Fernández,MEI,18,Espanha,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Desire Doue,PD,21,França,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Khvicha Kvaratskhelia,PE,25,Georgia,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Maghnes Akliouche,PD,24,França,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Mika Godts,PE,21,Bélgica,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Quentin Ndjantou,PE,19,França,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Ferrán Torres,CA,26,Espanha,Falta no jogo
Ligue 1,Paris Saint-Germain,não,Ousmane Dembélé,CA,29,França,Já no jogo
Ligue 1,Racing Club de Lens,sim,Ilan Jourdren,GOL,18,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Mathieu Gorgelin,GOL,36,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Régis Gurtner,GOL,40,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Robin Risser,GOL,22,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Jean-Clair Todibo,ZAG,27,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Jonathan Gradit,ZAG,34,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Kyllian Antonio,ZAG,18,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Maik Nawrocki,ZAG,25,Polônia,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Nidal Čelik,ZAG,20,Bosnia-Herzegovina,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Pierre Ganiou,ZAG,21,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Samson Baidoo,ZAG,22,Áustria,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Souleymane Sagnan,ZAG*,20,Mali,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Jhoanner Chavez,LE,24,Equador,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Matthieu Udol,LE,30,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Ruben Aguilar,LD,33,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Saud Abdulhamid,LD,27,Saudi Arabia,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Amadou Haïdara,MC,28,Mali,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Andrija Bulatović,MC,20,Montenegro,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Léopold Joursky,MC*,18,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Mezian Soares,MC,17,Portugal,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Mickaël Cuisance,MC*,27,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Yacine Titraoui,MC,23,Argélia,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Thorgan Hazard,MEI,33,Bélgica,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Abdallah Sima,PE,25,Senegal,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Florian Thauvin,PD,33,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Junior Kadile,PE,24,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Michał Skóraś,PE,26,Polônia,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Florian Sotoca,CA,36,França,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Franjo Ivanovic,CA,23,Áustria,Falta no jogo
Ligue 1,Racing Club de Lens,sim,Odsonne Edouard,CA,28,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Brice Samba,GOL,32,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Kilian Belazzoug,GOL,20,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Nicolas Lemaître,GOL*,29,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Abdelhamid Ait Boudlal,ZAG,20,Marrocos,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Alidu Seidu,ZAG,26,Gana,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Anthony Rouault,ZAG,25,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Charlie Cresswell,ZAG,24,Inglaterra,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Gonçalo Oliveira,ZAG,20,Portugal,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Bryan Reynolds,LD,25,Estados Unidos,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Mahamadou Nagida,LE,21,Camarões,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Przemysław Frankowski,LD,31,Polônia,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Quentin Merlin,LE,24,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Adrien Thomasson,MC,33,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Djaoui Cissé,MC,22,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Mahdi Camara,MC,28,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Valentin Rongier,MC,32,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Ayanda Sishuba,MEI,21,Bélgica,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Sebastian Szymański,MEI,27,Polônia,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Arnaud Nordin,PD,28,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Elias Legendre Quiñonez,PD,18,Equador,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Ludovic Blas,PD,29,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Boulaye Dia,CA,30,Senegal,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Eliezer Mayenda,CA,21,Espanha,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Esteban Lepaul,CA,26,França,Falta no jogo
Ligue 1,Stade Rennais FC 1901,sim,Musa Al Taamari,CA*,29,Jordan,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Filip Jörgensen,GOL,24,Dinamarca,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Miłosz Piekutowski,GOL,20,Polônia,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Abakar Sylla,ZAG,24,Costa do Marfim,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Andrew Omobamidele,ZAG,24,Irlanda,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Ismaël Doukouré,ZAG,23,França,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Jeyland Mitchell,ZAG,22,Costa Rica,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Karim Coulibaly,ZAG,19,Alemanha,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Lucas Høgsberg,ZAG,20,Dinamarca,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Genesis Antwi,LD,19,Inglaterra,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Mateo Del Blanco,LE,23,Argentina,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Oso,LE,23,Espanha,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Dario Essugo,VOL,21,Portugal,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Diogo Lobão,VOL,20,Portugal,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Maximillian Oyedele,VOL,22,Polônia,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Pape Diop,MC,23,Senegal,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Samir El Mourabet,MC,21,Marrocos,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Benjamin Brantlind,MEI,18,Suécia,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Gio Reyna,MEI,24,Estados Unidos,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Omari Kellyman,MEI,21,Inglaterra,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Fabio Baldé,PE,21,Alemanha,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Gessime Yassine,PD,21,França,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Martial Godo,PE,23,Inglaterra,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Samuel Amo-Ameyaw,PD,20,Inglaterra,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Sebastian Nanasi,PE,24,Suécia,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Yaya Diemé,PD,19,Senegal,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Conrad Harder,CA,21,Dinamarca,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Deivid Washington,CA,21,Brasil,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Jacobo Ortega,CA*,20,Espanha,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Joaquín Panichelli,CA,24,Argentina,Falta no jogo
Ligue 1,RC Strasbourg Alsace,sim,Sekou Mara,CA,24,França,Falta no jogo
Ligue 1,Toulouse FC,sim,Guillaume Restes,GOL,21,França,Falta no jogo
Ligue 1,Toulouse FC,sim,Mathys Niflore,GOL,19,França,Falta no jogo
Ligue 1,Toulouse FC,sim,David Odogu,ZAG,20,Alemanha,Falta no jogo
Ligue 1,Toulouse FC,sim,Mark McKenzie,ZAG,27,Estados Unidos,Falta no jogo
Ligue 1,Toulouse FC,sim,Rasmus Nicolaisen,ZAG,29,Dinamarca,Falta no jogo
Ligue 1,Toulouse FC,sim,Seny Koumbassa,ZAG,19,França,Falta no jogo
Ligue 1,Toulouse FC,sim,Rafik Messali,LD,23,Argélia,Falta no jogo
Ligue 1,Toulouse FC,sim,Niko Sigur,VOL,23,Canadá,Falta no jogo
Ligue 1,Toulouse FC,sim,Alexis Vossah,MC,18,França,Falta no jogo
Ligue 1,Toulouse FC,sim,Aymen Amaaouch,MC*,17,França,Falta no jogo
Ligue 1,Toulouse FC,sim,Cristian Cásseres Jr.,MC,26,Venezuela,Falta no jogo
Ligue 1,Toulouse FC,sim,Francis Abu,MC,25,Gana,Falta no jogo
Ligue 1,Toulouse FC,sim,Mathis Amougou,MC,20,França,Falta no jogo
Ligue 1,Toulouse FC,sim,Niklas Schmidt,MC,28,Alemanha,Falta no jogo
Ligue 1,Toulouse FC,sim,Théo Collin,MC*,20,França,Falta no jogo
Ligue 1,Toulouse FC,sim,Thomas Jørgensen,MC,21,Dinamarca,Falta no jogo
Ligue 1,Toulouse FC,sim,Aron Dönnum,PD,28,Noruega,Falta no jogo
Ligue 1,Toulouse FC,sim,Ilyas Azizi,PE,18,França,Falta no jogo
Ligue 1,Toulouse FC,sim,Sion Oppong,PE,19,Suécia,Falta no jogo
Ligue 1,Toulouse FC,sim,Casper Tengstedt,CA,26,Dinamarca,Falta no jogo
Ligue 1,Toulouse FC,sim,Jacen Russell-Rowe,CA,24,Canadá,Falta no jogo
Ligue 1,Toulouse FC,sim,Julián Vignolo,CA,20,Argentina,Falta no jogo
Ligue 1,Toulouse FC,sim,Santiago Hidalgo,CA,21,Argentina,Falta no jogo
Ligue 1,ES Troyes AC,sim,Hillel Konaté,GOL*,32,Burkina Faso,Falta no jogo
Ligue 1,ES Troyes AC,sim,Patrick Beach,GOL,23,Austrália,Falta no jogo
Ligue 1,ES Troyes AC,sim,Zacharie Boucher,GOL*,34,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Adrien Monfray,ZAG*,36,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Anis Ouzenadji,ZAG*,20,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Lucas Maronnier,ZAG*,26,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Michel Diaz,ZAG,23,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Paolo Gozzi Iweru,ZAG*,25,Itália,Falta no jogo
Ligue 1,ES Troyes AC,sim,Tom Akpakoun,ZAG*,21,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Yvann Titi,ZAG*,20,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Ismaëlben Boura,LE,26,Comoros,Falta no jogo
Ligue 1,ES Troyes AC,sim,Alexandre Phliponeau,MC*,26,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Antoine Mille,MC*,29,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Enisio Carneiro,MC*,19,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Iron Gomis,MC*,27,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Lassana Simakha,MC*,19,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Mouhamed Diop,MC*,26,Senegal,Falta no jogo
Ligue 1,ES Troyes AC,sim,Roman Murcy,MC*,20,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Karim Dermane,MEI,23,Togo,Falta no jogo
Ligue 1,ES Troyes AC,sim,Hugo Picard,PE,23,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Kandet Diawara,PE,26,Guiné,Falta no jogo
Ligue 1,ES Troyes AC,sim,Amadou Diakite,CA*,21,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Elijah Olaniyi Odede,CA*,19,Nigéria,Falta no jogo
Ligue 1,ES Troyes AC,sim,Ibrahim Traoré,CA*,20,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Jérémy Le Douaron,CA,28,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Merwan Ifnaoui,CA*,28,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Renaud Ripart,CA*,33,França,Falta no jogo
Ligue 1,ES Troyes AC,sim,Timothée Nkada,CA,27,França,Falta no jogo
```
