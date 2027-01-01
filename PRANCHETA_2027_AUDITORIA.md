# Auditoria — integração privada 2027.1 com elencos completos por região

**Escopo:** expansão da base privada 2027.1 para incluir todos os clubes das fontes fornecidas, atribuí-los às ligas indicadas pelos CSVs e projetar o conjunto certo em cada recorte do jogo. **Corte declarado das fontes:** 31/12/2026. Brasil, América do Sul e Europa permanecem separados; somente **Mundo Completo** combina os três universos.

A edição 2026 e seus blueprints foram preservados internamente como arquivo de compatibilidade para saves e para os quatro clubes brasileiros sem correspondência nas fontes. A edição não é oferecida para iniciar novas carreiras. Nenhum save foi apagado ou regravado. O JSON histórico 2027.0 também permanece inalterado e não é oferecido para novas carreiras.

## Contrato regional 2027.1

O artefato-mestre reúne o universo único de clubes. `storage.ts` cria projeções distintas pela lista canônica de competições de cada região; clubes e atletas só entram quando pertencem a uma competição daquele recorte. A América do Sul inclui a Série A brasileira, portanto seus 20 clubes também aparecem no recorte Brasil e não são duplicados no total Mundo Completo.

| Região | Clubes na projeção | Competições | Seleções | Clubes com elenco-fonte |
|---|---:|---:|---:|---:|
| Brasil | 118 | 4 divisões | 12 | 114 |
| América do Sul | 56 | 3 | 12 | 56 |
| Europa Elite | 96 | 5 | 12 | 96 |
| Mundo Completo | 250 únicos | 11 | 12 | 246 únicos |

- **Brasil:** Série A 20, Série B 20, Série C 24 e Série D 54. Os CSVs trazem 20, 20, 23 e 51 clubes, respectivamente; os quatro clubes brasileiros sem correspondência de elenco permanecem no universo usando os dados-base de 2026.
- **América do Sul:** Série A brasileira 20 + Liga Argentina 30 + competição continental 6. Não inclui clubes europeus nem clubes das Séries B–D.
- **Europa Elite:** Premier League 20, La Liga 20, Serie A italiana 20, Bundesliga 18 e Ligue 1 18.
- **Mundo Completo:** combina as quatro divisões brasileiras, as três competições sul-americanas e as cinco ligas europeias. O total 250 é deduplicado: 118 Brasil + 56 América do Sul + 96 Europa − 20 clubes brasileiros da Série A repetidos na visão sul-americana.

## Resultado do pacote mestre

| Métrica | Resultado |
|---|---:|
| Identidade | `private-real-world-2027-brazil-europe-south-america` |
| Temporada / versão / região do artefato | 2027 / 1.2.0 / Mundo Completo |
| Clubes / competições / seleções | 250 / 11 / 12 |
| Clubes criados a partir das fontes além do catálogo de 2026 | 152 |
| Registros totais de atletas no JSON | 7.227 |
| Atletas nomeados integrados dos CSVs | 5.328 |
| Reservas técnicos identificados como `[FICTÍCIO]` | 1.297 |
| Atletas retidos do blueprint 2026 (inclui jovens e fallback) | 602 |

Os 1.297 reservas são preenchimento local para cobertura técnica mínima de elenco e goleiros; não representam atletas reais. O JSON inclui também 602 atletas retidos da base 2026, incluindo jovens e os quatro clubes sem correspondência nas fontes.

## Cobertura das fontes e distribuição

As fontes incluem **1.560 linhas brasileiras**, **2.675 europeias** e **1.189 sul-americanas**, cobrindo **114, 96 e 36 clubes únicos**, respectivamente. A cobertura total é de 246 clubes-fonte únicos. Dos 98 clubes do catálogo canônico 2026, 94 tiveram correspondência nas fontes; foram adicionados os 152 clubes restantes: 62 do Brasil, 66 da Europa e 24 da América do Sul.

| Origem | Clubes das fontes | Clubes já correspondentes ao catálogo | Clubes adicionados ao pacote |
|---|---:|---:|---:|
| Brasil | 114 | 52 | 62 |
| Europa | 96 | 30 | 66 |
| América do Sul | 36 | 12 | 24 |
| **Total único** | **246** | **94** | **152** |

As equipes são associadas à série ou liga registrada no CSV; a atribuição da fonte 2027 é usada para novas carreiras, mesmo quando difere da divisão registrada no blueprint 2026. As listas `clubIds` das 11 competições foram reconstruídas para coincidir com todos os clubes atribuídos a cada liga.

Quatro clubes brasileiros sem elenco correspondente preservam os elencos-base de 2026: **Figueirense FC, Paraná Clube, Joinville EC e AA Aparecidense**. Eles explicam a diferença entre os 114 clubes brasileiros cobertos por fonte e os 118 clubes da projeção Brasil.

## Regras e limitações dos dados

- Os nomes de atletas e clubes das fontes são mantidos. IDs locais são determinísticos; nomes duplicados dentro de um clube recebem sufixo técnico.
- Posições compatíveis são mapeadas para o vocabulário do jogo. Rótulos amplos são aproximações (`DEF`→`CB`, `ATA`→`ST`, `PTA`→`LW`, `FB`→`RB`), não confirmação da função exata.
- 96 registros sul-americanos cuja posição não foi reconhecida foram excluídos do elenco jogável. Os 5.328 atletas nomeados são os registros aproveitados após esse filtro.
- Idades sem valor utilizável recebem 24 como valor técnico. Nacionalidades ausentes são marcadas como `Desconhecida`; não foram inferidas pelo nome. Em particular, a fonte brasileira não informa nacionalidade.
- Overall e potencial sem nota-fonte são estimativas locais, derivadas para o jogo; não são avaliações oficiais.
- Os clubes novos recebem IDs estáveis derivados da competição e do nome. Dados factuais ausentes, como cidade e estádio, são marcados como “Não informado”; cores, capacidade, reputação e finanças são valores técnicos genéricos, não informação verificada sobre esses clubes.
- As fontes refletem os arquivos recebidos; não houve verificação independente de cada vínculo de jogador, clube ou movimento após o corte declarado.

## Compatibilidade, disponibilidade e saves

- `privateRealCatalog.ts` e o catálogo 2026 não foram alterados. O JSON legado `privateRealWorld2027.json` foi preservado; o artefato expandido é `privateRealWorld2027_1.json`.
- As projeções regionais 2027.1 agora derivam os clubes pelas competições permitidas em cada região, em vez de filtrar pelos IDs do pequeno catálogo 2026. Atletas, competições e `clubIds` seguem a mesma fronteira regional.
- Em uma instalação sem preferência anterior, o perfil privado e a identidade mestre 2027.1 são selecionados por padrão; uma escolha explícita anterior pelo perfil fictício continua respeitada. Seleções antigas da edição built-in 2026 e da identidade histórica 2027.0 migram para 2027.1 sem apagar os dados arquivados.
- As edições 2026 não aparecem na lista de pacotes para novas carreiras, mas seus dados permanecem arquivados no projeto para compatibilidade e não são apagados. Os cartões regionais descrevem as ligas e a experiência de jogo com os totais 2027, sem mencionar CSVs ou detalhes de importação. O aviso condicional do gerenciador agora indica indisponibilidade da 2027.1 sem afirmar que ela está em preparação. Os botões regionais ativam a projeção 2027.1 correspondente.
- A edição legada 2027.0 (`private-real-world-2027-europe-south-america`) não é listada nem usada para novas carreiras. Se a preferência ativa apontar para essa identidade, ela é migrada para o master 2027.1. A migração não apaga nem regrava saves.
- O build público continua substituindo catálogos e JSONs privados por stubs. A checagem da build pública encontrou **zero** arquivos `privateRealWorld2027*` e **zero** arquivos com os marcadores `David Raya` ou `real-source-2027-`.

## Verificações executadas

- `python -m py_compile scripts/build-private-2027-pack.py` — aprovado.
- `npm.cmd run lint` — aprovado (`tsc --noEmit`).
- `npm.cmd test` — 311 testes aprovados, nenhum falhou; inclui default privado 2027.1, respeito à preferência fictícia explícita, arquivamento 2026 na lista de novas carreiras, projeções regionais, migração e preservação de saves.
- `npm.cmd run validate:world` — `valid=true`, zero alertas críticos, altos, médios ou baixos.
- `npm.cmd run build` — aprovada; a build privada contém o pacote completo 2027.1 e foi restaurada em `dist` após as verificações.
- `npm.cmd run build:store` — aprovada; encontrados **zero** arquivos `privateRealWorld2027*` e **zero** arquivos com marcadores privados (`David Raya` ou `real-source-2027-`).
- A build privada emite aviso de chunk `data-packs` acima do limite de 700 kB: **2.540,62 kB** minificado / **387,78 kB** gzip. É um aviso de tamanho, não falha de compilação.

## Artefatos e fontes

**Arquivos técnicos:** `scripts/build-private-2027-pack.py`, `src/data/packs/privateRealWorld2027_1.json`, `src/data/packs/storage.ts`, `src/data/packs/storage.test.ts`, `src/components/game/NewGameWizard.tsx` e `src/components/game/DataPackModal.tsx`. Nenhum commit ou PR foi criado.

**Fontes locais fornecidas pelo usuário:**

- Brasil: `D:\Prancheta\Elencos\elenco_completo_brasileirão_2027.csv` e `prancheta_brasil_2027.md`.
- Europa: `D:\Prancheta\Elencos\elencos_europa_2027.csv` e `prancheta_europa_2027.md`.
- América do Sul: `D:\Prancheta\Elencos\elencos_sulamerica_2027.csv` e `prancheta_sulamerica_2027.md`.

Referências de metodologia citadas nos materiais fornecidos: [transfer-fit](https://github.com/adeyanjufawaz/transfer-fit), [Fantasy Premier League 2026/27](https://github.com/vaastav/Fantasy-Premier-League/tree/master/data/2026-27), [SADA Latinoamérica](https://github.com/waltfilipe/sada-latinoamerica), [El Economista — mercado argentino 2027](https://eleconomista.com.ar/deportes/mercado-pases-2027-altas-bajas-30-equipos-primera-division-futbol-argentino-n100485), [Diario Neuquino — altas e baixas](https://diarioneuquino.com.ar/mercado-de-pases-del-futbol-argentino-altas-y-bajas-de-todos-los-equipos-de-la-liga-profesional/) e [La Nación — participantes da primeira divisão](https://www.lanacion.com.ar/deportes/futbol/ascensos-confirmados-que-equipos-subieron-a-la-primera-division-nid19122026/).
