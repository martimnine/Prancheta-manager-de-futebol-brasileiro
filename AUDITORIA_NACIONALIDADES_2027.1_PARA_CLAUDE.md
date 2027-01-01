# Auditoria de nacionalidades 2027.1 — inventário para Claude

## Contexto e objetivo

Esta lista foi extraída **depois** da normalização explícita já aplicada à base privada `privateRealWorld2027_1.json` e ao pack genérico `fictionalWorld2027.json`. Os dois packs têm os mesmos 7.227 valores de nacionalidade. Hoje há 109 rótulos distintos; 2.953 jogadores estão como `Desconhecida`. Na etapa anterior, 429 registros foram normalizados. A lista antiga de variantes brutas não foi arquivada separadamente; por isso, a revisão abaixo deve validar os rótulos finais e os aliases apresentados, não tentar reconstruir os textos de origem.

**As 12 seleções existentes não devem ser renomeadas.** Seus países canônicos são: `Brasil`, `Argentina`, `Uruguai`, `Colômbia`, `Equador`, `Chile`, `França`, `Espanha`, `Inglaterra`, `Alemanha`, `Portugal`, `Itália`. Não inferir nacionalidade pelo clube. Países/territórios fora dessa lista podem continuar com nacionalidade conhecida, mas isso não cria automaticamente uma seleção no jogo.

## Prompt pronto para enviar ao Claude

```text
Revise o inventário completo de nacionalidades abaixo para o padrão de nomes de países e territórios em português brasileiro. Também revise a lista de aliases já aplicados no final deste documento.

Para cada rótulo, devolva uma tabela com: (1) rótulo atual, (2) forma canônica recomendada em PT-BR, (3) decisão: MANTER ou ALTERAR, (4) explicação curta, (5) confiança ALTA/MÉDIA/BAIXA. Não omita nenhum rótulo. Preserve o total de jogadores de cada linha como referência, sem alterar contagens.

Regras obrigatórias:
- Não invente cidadania nem deduza nacionalidade por clube, cidade, nome ou liga.
- `Desconhecida` deve continuar sem atribuição; nunca a converta para um país.
- Não crie, renomeie ou ficcionalize seleções. Os países das 12 seleções existentes devem permanecer exatamente: Brasil, Argentina, Uruguai, Colômbia, Equador, Chile, França, Espanha, Inglaterra, Alemanha, Portugal, Itália.
- Não force países que não estão entre essas 12 a corresponder a uma seleção existente.
- Preserve distinções usadas no futebol entre Inglaterra, Escócia, País de Gales e Irlanda do Norte; não as substitua automaticamente por Reino Unido.
- Trate Kosovo, Guadalupe, Martinica e outros territórios/identidades futebolísticas com cuidado. Se houver mais de uma convenção plausível, marque BAIXA e recomende MANTER até decisão humana em vez de adivinhar.
- Use a forma corrente em português brasileiro, não transliteração inventada. Acentuação, cedilha e grafia devem ser verificadas.
- Não reescreva os JSONs nem proponha mudanças de IDs, jogadores, clubes ou dados de gameplay.

No fim, destaque apenas as linhas com confiança baixa ou decisão que dependa de convenção de futebol/território. Entregue também um mapa determinístico `rótulo atual -> forma canônica` apenas para as linhas ALTERAR.
```

## Inventário atual (rótulo e quantidade)

| Rótulo atual | Jogadores | Relação com seleções existentes |
|---|---:|---|
| Albânia | 7 | Sem seleção correspondente neste pack |
| Alemanha | 298 | País de seleção existente |
| Angola | 4 | Sem seleção correspondente neste pack |
| Argentina | 832 | País de seleção existente |
| Argélia | 25 | Sem seleção correspondente neste pack |
| Armênia | 1 | Sem seleção correspondente neste pack |
| Arábia Saudita | 1 | Sem seleção correspondente neste pack |
| Austrália | 6 | Sem seleção correspondente neste pack |
| Benin | 2 | Sem seleção correspondente neste pack |
| Bolívia | 1 | Sem seleção correspondente neste pack |
| Brasil | 439 | País de seleção existente |
| Bulgária | 7 | Sem seleção correspondente neste pack |
| Burkina Faso | 6 | Sem seleção correspondente neste pack |
| Burundi | 1 | Sem seleção correspondente neste pack |
| Bélgica | 60 | Sem seleção correspondente neste pack |
| Bósnia e Herzegovina | 10 | Sem seleção correspondente neste pack |
| Cabo Verde | 1 | Sem seleção correspondente neste pack |
| Camarões | 17 | Sem seleção correspondente neste pack |
| Canadá | 12 | Sem seleção correspondente neste pack |
| Chile | 48 | País de seleção existente |
| China | 1 | Sem seleção correspondente neste pack |
| Colômbia | 81 | País de seleção existente |
| Comores | 2 | Sem seleção correspondente neste pack |
| Coreia do Sul | 8 | Sem seleção correspondente neste pack |
| Costa do Marfim | 39 | Sem seleção correspondente neste pack |
| Costa Rica | 2 | Sem seleção correspondente neste pack |
| Croácia | 30 | Sem seleção correspondente neste pack |
| Desconhecida | 2953 | Sem país informado; preservar |
| Dinamarca | 43 | Sem seleção correspondente neste pack |
| Egito | 4 | Sem seleção correspondente neste pack |
| Equador | 42 | País de seleção existente |
| Escócia | 16 | Sem seleção correspondente neste pack |
| Eslováquia | 7 | Sem seleção correspondente neste pack |
| Eslovênia | 8 | Sem seleção correspondente neste pack |
| Espanha | 407 | País de seleção existente |
| Estados Unidos | 33 | Sem seleção correspondente neste pack |
| Estônia | 1 | Sem seleção correspondente neste pack |
| Filipinas | 1 | Sem seleção correspondente neste pack |
| Finlândia | 5 | Sem seleção correspondente neste pack |
| França | 365 | País de seleção existente |
| Gabão | 3 | Sem seleção correspondente neste pack |
| Gana | 23 | Sem seleção correspondente neste pack |
| Geórgia | 11 | Sem seleção correspondente neste pack |
| Grécia | 12 | Sem seleção correspondente neste pack |
| Guadalupe | 3 | Sem seleção correspondente neste pack |
| Guiné | 9 | Sem seleção correspondente neste pack |
| Guiné Equatorial | 1 | Sem seleção correspondente neste pack |
| Guiné-Bissau | 6 | Sem seleção correspondente neste pack |
| Gâmbia | 3 | Sem seleção correspondente neste pack |
| Haiti | 4 | Sem seleção correspondente neste pack |
| Hungria | 6 | Sem seleção correspondente neste pack |
| Indonésia | 4 | Sem seleção correspondente neste pack |
| Inglaterra | 235 | País de seleção existente |
| Irlanda | 15 | Sem seleção correspondente neste pack |
| Irlanda do Norte | 7 | Sem seleção correspondente neste pack |
| Islândia | 8 | Sem seleção correspondente neste pack |
| Israel | 3 | Sem seleção correspondente neste pack |
| Itália | 242 | País de seleção existente |
| Jamaica | 4 | Sem seleção correspondente neste pack |
| Japão | 32 | Sem seleção correspondente neste pack |
| Jordânia | 1 | Sem seleção correspondente neste pack |
| Kosovo | 9 | Sem seleção correspondente neste pack |
| Letônia | 1 | Sem seleção correspondente neste pack |
| Lituânia | 2 | Sem seleção correspondente neste pack |
| Luxemburgo | 2 | Sem seleção correspondente neste pack |
| Macedônia do Norte | 2 | Sem seleção correspondente neste pack |
| Mali | 18 | Sem seleção correspondente neste pack |
| Malásia | 1 | Sem seleção correspondente neste pack |
| Marrocos | 40 | Sem seleção correspondente neste pack |
| Martinica | 1 | Sem seleção correspondente neste pack |
| Mauritânia | 2 | Sem seleção correspondente neste pack |
| Montenegro | 5 | Sem seleção correspondente neste pack |
| Mozambique | 1 | Sem seleção correspondente neste pack |
| México | 1 | Sem seleção correspondente neste pack |
| Nigéria | 31 | Sem seleção correspondente neste pack |
| Noruega | 24 | Sem seleção correspondente neste pack |
| Nova Zelândia | 2 | Sem seleção correspondente neste pack |
| Níger | 1 | Sem seleção correspondente neste pack |
| Paraguai | 64 | Sem seleção correspondente neste pack |
| País de Gales | 13 | Sem seleção correspondente neste pack |
| Países Baixos | 72 | Sem seleção correspondente neste pack |
| Peru | 2 | Sem seleção correspondente neste pack |
| Polônia | 25 | Sem seleção correspondente neste pack |
| Portugal | 55 | País de seleção existente |
| Quênia | 1 | Sem seleção correspondente neste pack |
| República Centro-Africana | 3 | Sem seleção correspondente neste pack |
| República Democrática do Congo | 11 | Sem seleção correspondente neste pack |
| República do Congo | 2 | Sem seleção correspondente neste pack |
| República Dominicana | 2 | Sem seleção correspondente neste pack |
| Romênia | 5 | Sem seleção correspondente neste pack |
| Rússia | 3 | Sem seleção correspondente neste pack |
| Senegal | 42 | Sem seleção correspondente neste pack |
| Serra Leoa | 1 | Sem seleção correspondente neste pack |
| Suriname | 4 | Sem seleção correspondente neste pack |
| Suécia | 32 | Sem seleção correspondente neste pack |
| Suíça | 41 | Sem seleção correspondente neste pack |
| Sérvia | 22 | Sem seleção correspondente neste pack |
| Tailândia | 1 | Sem seleção correspondente neste pack |
| Tanzânia | 1 | Sem seleção correspondente neste pack |
| Tchéquia | 10 | Sem seleção correspondente neste pack |
| Togo | 3 | Sem seleção correspondente neste pack |
| Tunísia | 4 | Sem seleção correspondente neste pack |
| Turquia | 20 | Sem seleção correspondente neste pack |
| Ucrânia | 8 | Sem seleção correspondente neste pack |
| Uruguai | 134 | País de seleção existente |
| Uzbequistão | 1 | Sem seleção correspondente neste pack |
| Venezuela | 4 | Sem seleção correspondente neste pack |
| Zâmbia | 2 | Sem seleção correspondente neste pack |
| Áustria | 38 | Sem seleção correspondente neste pack |

## Aliases explícitos já configurados para normalização

A tabela abaixo lista chaves de alias do gerador para revisão; algumas podem não ter aparecido nesta versão específica. Chaves em ASCII são comparadas sem acentos e sem diferença entre maiúsculas/minúsculas.

| Variante / chave normalizada | Destino configurado |
|---|---|
| albania | Albânia |
| armenia | Armênia |
| australia | Austrália |
| austria | Áustria |
| belgica | Bélgica |
| bolivia | Bolívia |
| bosnia-herzegovina | Bósnia e Herzegovina |
| brazil | Brasil |
| bulgaria | Bulgária |
| cape verde islands | Cabo Verde |
| central african republic | República Centro-Africana |
| china pr | China |
| colombia | Colômbia |
| comoros | Comores |
| congo | República do Congo |
| congo dr | República Democrática do Congo |
| dominican republic | República Dominicana |
| dr congo | República Democrática do Congo |
| ecuador | Equador |
| england | Inglaterra |
| equatorial guinea | Guiné Equatorial |
| estonia | Estônia |
| france | França |
| gabon | Gabão |
| gambia | Gâmbia |
| georgia | Geórgia |
| guadeloupe | Guadalupe |
| guinea | Guiné |
| guinea-bissau | Guiné-Bissau |
| holanda | Países Baixos |
| holland | Países Baixos |
| indonesia | Indonésia |
| italy | Itália |
| japan | Japão |
| jordan | Jordânia |
| kenya | Quênia |
| latvia | Letônia |
| lithuania | Lituânia |
| luxembourg | Luxemburgo |
| malaysia | Malásia |
| martinique | Martinica |
| mauritania | Mauritânia |
| n/a | Desconhecida |
| netherlands | Países Baixos |
| new zealand | Nova Zelândia |
| niger | Níger |
| nigeria | Nigéria |
| north macedonia | Macedônia do Norte |
| paraguay | Paraguai |
| philippines | Filipinas |
| poland | Polônia |
| romania | Romênia |
| russia | Rússia |
| saudi arabia | Arábia Saudita |
| sierra leone | Serra Leoa |
| spain | Espanha |
| sweden | Suécia |
| switzerland | Suíça |
| tanzania | Tanzânia |
| thailand | Tailândia |
| turkey | Turquia |
| united states | Estados Unidos |
| unknown | Desconhecida |
| uruguay | Uruguai |
| uzbekistan | Uzbequistão |
| zambia | Zâmbia |

## Restrições para a aplicação posterior

A resposta do Claude é uma proposta de revisão, não autorização para aplicar alterações automaticamente. Antes de mudar os packs, comparar a tabela proposta com estes dados e aceitar apenas correções inequívocas de grafia/idioma. Qualquer ambiguidade fica para decisão humana. Depois, aplicar o mesmo mapa aos dois packs, regenerar o genérico pelo script e testar elegibilidade; não alterar `nationalTeams.name`, `shortName` ou `country`.
