# Pesquisa de seleções nacionais restantes — Prancheta 2027.1

## Escopo atual

O pack tem 7,227 jogadores, 12 seleções já existentes e 1,096 jogadores com nacionalidade conhecida que não coincide com nenhuma seleção cadastrada, distribuídos por 96 rótulos. Há ainda 2,953 jogadores como `Desconhecida`; esses não entram nesta pesquisa e não podem receber nacionalidade por inferência.

**Manter sem alteração as 12 seleções existentes:** `Brasil`, `Argentina`, `Uruguai`, `Colômbia`, `Equador`, `Chile`, `França`, `Espanha`, `Inglaterra`, `Alemanha`, `Portugal`, `Itália`.

## Prompt para enviar ao Claude

Anexe este Markdown e envie o texto abaixo. Peça um arquivo de resposta separado em Markdown.

```text
Pesquise se devemos adicionar ao jogo seleções nacionais correspondentes às nacionalidades conhecidas listadas no inventário anexo. O objetivo é preparar uma recomendação de dados para uma simulação de futebol, não escrever código nem criar elencos.

Analise todas as 96 linhas, sem omitir nenhuma, e preserve exatamente as contagens de jogadores. Para cada rótulo, entregue:
1. Rótulo atual e quantidade de jogadores.
2. Nome canônico do país/identidade em português brasileiro, para servir de chave de nacionalidade.
3. Classificação esportiva: associação membro da FIFA; associação/seleção regional sem filiação à FIFA; território/identidade futebolística; ou outro caso.
4. Recomendação: ADICIONAR seleção, OPCIONAL, NÃO ADICIONAR, ou DECISÃO HUMANA.
5. Fonte oficial e link. Priorize FIFA e confederação regional para filiação esportiva; use fontes confiáveis em português para a forma do nome do país.
6. Observação curta quando a condição esportiva diferir do reconhecimento diplomático ou quando houver ambiguidade territorial.

Regras:
- Não altere as 12 seleções atuais nem seus nomes/countries: Brasil, Argentina, Uruguai, Colômbia, Equador, Chile, França, Espanha, Inglaterra, Alemanha, Portugal, Itália.
- Não renomeie países para fazê-los coincidir com outro país; um rótulo deve corresponder à identidade real pesquisada.
- Não crie seleções fictícias nem invente cidadanias, jogadores, convocações, técnicos, bandeiras, escudos ou kits.
- Nacionalidades conhecidas fora das 12 podem permanecer no pack sem seleção caso a pesquisa recomende não adicionar; não force sua inclusão.
- Kosovo: diferencie filiação esportiva à FIFA de reconhecimento diplomático. Recomende uma política esportiva consistente e marque DECISÃO HUMANA se não for possível resolver sem escolha de produto.
- Guadalupe e Martinica: verifique separadamente a relação com FIFA e Concacaf; não as converta automaticamente para França.
- Escócia, País de Gales e Irlanda do Norte são identidades futebolísticas distintas; preserve-as como distintas de Inglaterra e Reino Unido.
- Não inclua os 2.953 registros `Desconhecida`: não há base segura para atribuí-los.
- O jogo pode formar pools a partir de jogadores que já têm uma nacionalidade correspondente. Não proponha reescrever jogadores nem ampliar o pool com cidadanias inferidas.
- Esta é pesquisa e recomendação, não instrução para editar arquivos. Não altere JSONs nem gere IDs.

Entregue uma tabela completa e, ao final, resuma: (A) seleções recomendadas para adicionar; (B) opcionais; (C) decisões humanas; (D) não adicionar. Sugira também uma regra única de escopo para o jogo, por exemplo usar filiação FIFA como critério principal, explicando exceções e fontes.
```

## Inventário atual: nacionalidades conhecidas sem equipe cadastrada

| Rótulo atual | Jogadores | Situação no pack |
|---|---:|---|
| Albânia | 7 | Sem seleção nacional correspondente atualmente |
| Angola | 4 | Sem seleção nacional correspondente atualmente |
| Argélia | 25 | Sem seleção nacional correspondente atualmente |
| Armênia | 1 | Sem seleção nacional correspondente atualmente |
| Arábia Saudita | 1 | Sem seleção nacional correspondente atualmente |
| Austrália | 6 | Sem seleção nacional correspondente atualmente |
| Benim | 2 | Sem seleção nacional correspondente atualmente |
| Bolívia | 1 | Sem seleção nacional correspondente atualmente |
| Bulgária | 7 | Sem seleção nacional correspondente atualmente |
| Burkina Faso | 6 | Sem seleção nacional correspondente atualmente |
| Burundi | 1 | Sem seleção nacional correspondente atualmente |
| Bélgica | 60 | Sem seleção nacional correspondente atualmente |
| Bósnia e Herzegovina | 10 | Sem seleção nacional correspondente atualmente |
| Cabo Verde | 1 | Sem seleção nacional correspondente atualmente |
| Camarões | 17 | Sem seleção nacional correspondente atualmente |
| Canadá | 12 | Sem seleção nacional correspondente atualmente |
| China | 1 | Sem seleção nacional correspondente atualmente |
| Comores | 2 | Sem seleção nacional correspondente atualmente |
| Coreia do Sul | 8 | Sem seleção nacional correspondente atualmente |
| Costa do Marfim | 39 | Sem seleção nacional correspondente atualmente |
| Costa Rica | 2 | Sem seleção nacional correspondente atualmente |
| Croácia | 30 | Sem seleção nacional correspondente atualmente |
| Dinamarca | 43 | Sem seleção nacional correspondente atualmente |
| Egito | 4 | Sem seleção nacional correspondente atualmente |
| Escócia | 16 | Sem seleção nacional correspondente atualmente |
| Eslováquia | 7 | Sem seleção nacional correspondente atualmente |
| Eslovênia | 8 | Sem seleção nacional correspondente atualmente |
| Estados Unidos | 33 | Sem seleção nacional correspondente atualmente |
| Estônia | 1 | Sem seleção nacional correspondente atualmente |
| Filipinas | 1 | Sem seleção nacional correspondente atualmente |
| Finlândia | 5 | Sem seleção nacional correspondente atualmente |
| Gabão | 3 | Sem seleção nacional correspondente atualmente |
| Gana | 23 | Sem seleção nacional correspondente atualmente |
| Geórgia | 11 | Sem seleção nacional correspondente atualmente |
| Grécia | 12 | Sem seleção nacional correspondente atualmente |
| Guadalupe | 3 | Sem seleção nacional correspondente atualmente |
| Guiné | 9 | Sem seleção nacional correspondente atualmente |
| Guiné Equatorial | 1 | Sem seleção nacional correspondente atualmente |
| Guiné-Bissau | 6 | Sem seleção nacional correspondente atualmente |
| Gâmbia | 3 | Sem seleção nacional correspondente atualmente |
| Haiti | 4 | Sem seleção nacional correspondente atualmente |
| Hungria | 6 | Sem seleção nacional correspondente atualmente |
| Indonésia | 4 | Sem seleção nacional correspondente atualmente |
| Irlanda | 15 | Sem seleção nacional correspondente atualmente |
| Irlanda do Norte | 7 | Sem seleção nacional correspondente atualmente |
| Islândia | 8 | Sem seleção nacional correspondente atualmente |
| Israel | 3 | Sem seleção nacional correspondente atualmente |
| Jamaica | 4 | Sem seleção nacional correspondente atualmente |
| Japão | 32 | Sem seleção nacional correspondente atualmente |
| Jordânia | 1 | Sem seleção nacional correspondente atualmente |
| Kosovo | 9 | Sem seleção nacional correspondente atualmente |
| Letônia | 1 | Sem seleção nacional correspondente atualmente |
| Lituânia | 2 | Sem seleção nacional correspondente atualmente |
| Luxemburgo | 2 | Sem seleção nacional correspondente atualmente |
| Macedônia do Norte | 2 | Sem seleção nacional correspondente atualmente |
| Mali | 18 | Sem seleção nacional correspondente atualmente |
| Malásia | 1 | Sem seleção nacional correspondente atualmente |
| Marrocos | 40 | Sem seleção nacional correspondente atualmente |
| Martinica | 1 | Sem seleção nacional correspondente atualmente |
| Mauritânia | 2 | Sem seleção nacional correspondente atualmente |
| Montenegro | 5 | Sem seleção nacional correspondente atualmente |
| Moçambique | 1 | Sem seleção nacional correspondente atualmente |
| México | 1 | Sem seleção nacional correspondente atualmente |
| Nigéria | 31 | Sem seleção nacional correspondente atualmente |
| Noruega | 24 | Sem seleção nacional correspondente atualmente |
| Nova Zelândia | 2 | Sem seleção nacional correspondente atualmente |
| Níger | 1 | Sem seleção nacional correspondente atualmente |
| Paraguai | 64 | Sem seleção nacional correspondente atualmente |
| País de Gales | 13 | Sem seleção nacional correspondente atualmente |
| Países Baixos | 72 | Sem seleção nacional correspondente atualmente |
| Peru | 2 | Sem seleção nacional correspondente atualmente |
| Polônia | 25 | Sem seleção nacional correspondente atualmente |
| Quênia | 1 | Sem seleção nacional correspondente atualmente |
| República Centro-Africana | 3 | Sem seleção nacional correspondente atualmente |
| República Democrática do Congo | 11 | Sem seleção nacional correspondente atualmente |
| República do Congo | 2 | Sem seleção nacional correspondente atualmente |
| República Dominicana | 2 | Sem seleção nacional correspondente atualmente |
| Romênia | 5 | Sem seleção nacional correspondente atualmente |
| Rússia | 3 | Sem seleção nacional correspondente atualmente |
| Senegal | 42 | Sem seleção nacional correspondente atualmente |
| Serra Leoa | 1 | Sem seleção nacional correspondente atualmente |
| Suriname | 4 | Sem seleção nacional correspondente atualmente |
| Suécia | 32 | Sem seleção nacional correspondente atualmente |
| Suíça | 41 | Sem seleção nacional correspondente atualmente |
| Sérvia | 22 | Sem seleção nacional correspondente atualmente |
| Tailândia | 1 | Sem seleção nacional correspondente atualmente |
| Tanzânia | 1 | Sem seleção nacional correspondente atualmente |
| Tchéquia | 10 | Sem seleção nacional correspondente atualmente |
| Togo | 3 | Sem seleção nacional correspondente atualmente |
| Tunísia | 4 | Sem seleção nacional correspondente atualmente |
| Turquia | 20 | Sem seleção nacional correspondente atualmente |
| Ucrânia | 8 | Sem seleção nacional correspondente atualmente |
| Uzbequistão | 1 | Sem seleção nacional correspondente atualmente |
| Venezuela | 4 | Sem seleção nacional correspondente atualmente |
| Zâmbia | 2 | Sem seleção nacional correspondente atualmente |
| Áustria | 38 | Sem seleção nacional correspondente atualmente |

## Nota de segurança dos dados

Este inventário descreve apenas rótulos de nacionalidade e contagens. Não contém nomes de jogadores. Os packs não foram alterados ao gerar este documento. A proposta do Claude deverá ser revisada antes de qualquer integração; seleções humanas e direito de distribuição de conteúdo continuam sujeitos a validação separada.
