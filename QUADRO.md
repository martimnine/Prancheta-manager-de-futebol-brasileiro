# Quadro de trabalho — clima, prospecção e polimento de telas

**Status:** clima determinístico/física de bola e MERC-01 validados; auditoria visual estática concluída (17 famílias, 46 superfícies; sem validação em browser); remoção da Loja Pix alinhada ao GDD; rede de olheiros é a próxima frente de domínio.

## Direção visual

Referências já registradas no GDD: CM16/SM27 para densidade de dia de jogo, PES 2021 para apresentações pontuais e Empire Eleven 2026 para superfícies escurecidas. Paleta existente: `#050A13`, `#0B1526`, `#F5F8FC`, `#6CC4F5`, `#FFC53D`; fontes oficiais: Barlow Condensed e Plus Jakarta Sans. Aplicar glassmorphism de modo contido, com borda/superfície funcional e contraste, sem neon, brilho gratuito, cartões repetitivos ou vidro sobre o gramado.

## Frentes e critérios de pronto

| ID | Dono | Estado | Critério de aceite |
|---|---|---|---|
| UI-01 — inventário e auditoria de telas secundárias | Orquestrador + agentes de tela | Concluído (estático; sem browser) | Cobertura de 17 famílias e 46 superfícies; achados citam componentes/classes observados, separam evidência de hipótese e respeitam os arquivos protegidos. Validar viewport/contraste/teclado em browser antes de refinar. |
| PROD-01 — produto offline sem Loja Pix | Orquestrador | Concluído e validado | Entradas, montagens, rotas e infraestrutura exclusivas removidas; saves, APIs de dados e economia esportiva preservados; endpoints testados como indisponíveis; suíte/typecheck/build aprovados. |
| SIM-01 — ambiente climático determinístico | Orquestrador (liderança) | Concluído | Perfil resolvido por fixture/dia; snapshot opcional validado; briefing, simulação completa, worker e partida ao vivo compartilham o resolver; fixtures legadas continuam válidas sem aumento da versão de save. |
| SIM-02 — física de bola sob clima | Orquestrador (liderança) | Concluído | Integrador determinístico de 20 ms com vento, gravidade, arrasto sensível a temperatura/umidade/precipitação e resistência do gramado; efeito limitado ao chute, sem mudar xG nem a ordem de RNG; suíte e calibração automatizada passam. |
| BASE-01 — rede regional de olheiros de base | Orquestrador (liderança) | Próxima frente | Cobertura regional offline, atribuições/custos/progresso idempotentes e relatórios que referenciam atletas existentes; nenhum jogador duplicado ou criado apenas por ser observado; migração de saves e testes de seed fixo. |
| MERC-01 — cláusulas contratuais executáveis | Orquestrador | Concluído e validado | Multa de liberação e sell-on persistem no contrato; compra/venda direta, negociação e IA–IA liquidam repasse uma vez; principal AI–AI tem ledger pareado; settlement usa lucro em bps, é idempotente e mantém direito pendente sem beneficiário; empréstimos retornam ao fim do prazo sem liquidar sell-on; saves legados não recebem direitos retroativos. Configuração e rejeição de parcelas/bônus têm testes diretos. |
| UI-02 — refinamento glass das superfícies | Orquestrador após auditoria | Aguardando auditoria visual | Refinar componente a componente, usando estilos locais; alvos de 44 px, contraste, foco, responsividade 360 px, estados vazio/erro/carregando e `reduceMotion`; não editar `InteractiveSceneStage.tsx`, `GameShell.tsx`, `src/styles/components.css` ou `src/styles/tokens.css`. |
| IMR-01 — coletiva e resposta tática | Orquestrador | Em levantamento | Reusar coletivas/eventos e lógica rival existentes; contextualizar com fatos determinísticos; nenhum LLM decide resultado. |
| IMR-02 — áudio e evolução do gramado | Orquestrador | Em levantamento | Uma fonte de eventos, áudio local/offline com controles e variações sem duplicidade; efeitos de gramado ligados ao clima/estado simulado, sem sacrificar movimento reduzido/economia. |
| ART-01 — Blender/3D | Orquestrador | Blender não encontrado nos caminhos verificados | Confirmar instalação e licença de cada asset; provar loader/export GLB, cache offline, fallback 2D e orçamento mobile antes de criar conteúdo de produção. |
| QA-01 — integração | Orquestrador | Validação desta etapa — MERC-01 | `npm.cmd test` 77/77, `npm.cmd run lint` e `npm.cmd run build` passaram; build ainda alerta sobre `__dirname`, chunk acima de 500 kB e timing do plugin PWA. Playtest humano e validação visual em browser ainda não foram executados. Sem publicação ou commit enquanto Git não estiver disponível. |

## Ordem de execução

1. Clima/física e MERC-01: contratos e testes fechados; manter o comportamento coberto ao integrar novos sistemas.
2. Próxima frente de domínio: implementar a rede de base em módulo isolado, com estado de save opcional e migração idempotente.
3. Refinar superfícies de UI após o inventário, sem escrita paralela em arquivos compartilhados.
4. Tratar coletiva/IA/áudio/gramado e Blender como frentes isoladas, verificando primeiro contratos e limitações reais do ambiente.

## Limitações descobertas

- O clima agora afeta a física probabilística dos chutes; ainda não produz trajetória física persistida nem animação de bola no campo ao vivo.
- A simulação principal continua probabilística por minuto; o caminho ao vivo posiciona a bola em coordenadas abstratas e não tem velocidade/vetor persistidos.
- A “Rede de Olheiros” atual filtra profissionais/agentes livres do save. Captação Sub-20 é fluxo separado; seus IDs usam `Date.now()` e precisam ser tratados separadamente para não criar colisões.
- MERC-01: o sell-on é liquidado em transferência permanente, apenas sobre a mais-valia; empréstimos não disparam. Parcelamento 2x e bônus por jogos não são oferecidos até terem vencimento/cobrança implementados.
- Coletivas e tática rival por regras já existem parcialmente; o áudio é Web Audio sintetizado para alguns eventos, sem narrador encontrado; não há pipeline de modelo GLB em uso.
- A auditoria UI-01 foi estática; não valida contraste medido, viewport real, foco/teclado em browser ou comportamento com toque.
- `GameShell.tsx`, `InteractiveSceneStage.tsx`, `src/styles/components.css` e `src/styles/tokens.css` permanecem protegidos e serão somente lidos.
