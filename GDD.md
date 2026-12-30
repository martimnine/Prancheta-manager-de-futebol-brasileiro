# GDD — Prancheta: Manager de Futebol Brasileiro

## Fantasia do jogador
Assumir a gestão de um clube brasileiro: planejar escalação, tática, treino e mercado, acompanhar partidas e responder às consequências esportivas e financeiras das decisões.

## Plataformas e público
O produto final é voltado a Android (APK via Capacitor) e Windows (desktop via Tauri). O navegador serve como ambiente de desenvolvimento e teste. O público são fãs de futebol e de jogos de gestão que querem uma carreira local e jogável sem depender de conexão.

## Ciclo principal
Analisar o clube → planejar treino e escalação → preparar a partida → acompanhar ou simular o jogo → interpretar o relatório → corrigir o planejamento → lidar com consequências → avançar a carreira.

## Modos e conteúdo
- Carreira de clube, carreira de seleção nacional ou carreira dupla.
- Universo fictício como opção pública padrão e pacote de base real privada como opção pessoal separada.
- Partidas com ritmos instantâneo, resumo, destaques e ao vivo; a apresentação visual não altera a simulação autoritativa.
- Carreira principal, saves e dados locais seguem a direção offline-first.

## Fora do escopo do produto
Multiplayer competitivo, dependência de serviço online para a carreira principal, moeda virtual, microtransações e Loja Pix. O jogo permanece premium, sem loja de itens.

## Direção de arte e interface
A interface prioriza leitura rápida de placar, prancheta e jornal esportivo, com densidade funcional e superfícies verde-estádio escuras. Referências registradas no projeto: CM16/SM27 para o dia de jogo, PES 2021 para cenas imersivas e Empire Eleven 2026 para o tratamento de superfícies verde-estádio. Paleta principal: `#050A13` (arena), `#0B1526` (prancheta), `#F5F8FC` (texto), `#6CC4F5` (informação) e `#FFC53D` (ação/destaque). Tipografia oficial (regra estrita das 2 fontes): Barlow Condensed para placares, OVR e títulos editoriais; Plus Jakarta Sans (com `tabular-nums`) para toda a interface e tabelas.
