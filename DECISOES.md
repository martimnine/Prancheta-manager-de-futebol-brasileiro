# Decisões do projeto

## Apresentação da partida e movimento reduzido — 2026-12-27
- A engine segue autoritativa; perfis visuais, efeitos e durações não alimentam a simulação.
- Não desenhar linhas de passe/chute ou efeitos de gol em pontos presumidos. Sem coordenadas explícitas no payload, omitir esses elementos; manter apenas trilhas entre posições de bola já observadas.
- `reduceMotion` local e `prefers-reduced-motion` do sistema desativam todos os adornos móveis, zeram durações e removem transições do campo. Etiquetas informativas estáticas permanecem.
- `economyMode` continua forçando o perfil `compact`.

## Assistente de novo jogo — 2026-12-27
- O cabeçalho deve compartilhar a identidade escura verde-estádio já presente na partida, em vez da faixa clara que destoa das demais telas.
- Preservar nomes, ordem, seleção de perfil, indicador de etapa, navegação e destaque dourado de ação; esta decisão é de apresentação e acessibilidade, não altera regras ou dados da carreira.

## Clima determinístico e física da bola — 2026-12-27
- O ambiente é resolvido de forma pura por `fixture.id` + `day`; fixtures podem persistir um snapshot opcional validado. Fixtures antigas sem esse campo continuam carregando e recebem um ambiente determinístico. A versão do save permanece `2.0`.
- A física reside em `src/sim/match/ballPhysics.ts`: passo fixo de 20 ms, vento relativo, gravidade, arrasto, resistência ao rolamento e influência de temperatura, umidade superficial e precipitação. A alternativa de clima apenas textual foi descartada porque não altera o comportamento da bola.
- A trajetória ajusta somente as probabilidades de conversão e de chute no alvo, com multiplicador limitado a `[0.85, 1.15]`. xG, geração de chances, pênaltis e ordem de consumo do RNG de gameplay permanecem inalterados; não há modificadores gerais de posse, tática ou stamina.
- Briefing, simulação completa, worker e partida ao vivo compartilham o mesmo resolvedor ambiental. A partida ao vivo ainda apresenta a bola com coordenadas abstratas; não se afirma que a nova física produz animação visual ou persiste vetores de trajetória.
- Validação após a implementação: `npm.cmd test` (67/67), `npm.cmd run lint` e `npm.cmd run build` passaram. O build mantém avisos do Vite sobre `__dirname` e sobre o chunk JavaScript acima de 500 kB; não foram tratados nesta etapa.

## Produto offline sem loja — 2026-12-27
- Seguir o GDD: o Prancheta é premium, offline-first e não inclui moeda virtual, microtransações ou Loja Pix.
- Remover as entradas e montagens da loja, o modal de checkout, rotas de pagamentos/carteira/admin, provedor sandbox, ledger comercial e respectivas variáveis de ambiente. As rotas removidas não têm consumidores fora desse fluxo.
- Carreiras/saves e economia esportiva (transferências e finanças do clube) permanecem inalterados; nenhuma versão ou migração de save é necessária. A API de dados licenciados/health permanece independente.

## Cláusulas de transferência executáveis — 2026-12-27
- Persistir termos opcionais em `Player.contractClauses` sem aumentar a versão do save 2.0. Multa de liberação é preço de transferência permanente aceito sem aprovação do vendedor; não é rescisão trabalhista.
- Sell-on incide apenas sobre a mais-valia (`max(0, preço da revenda - baseAmount)`) na taxa `rateBps`; o repasse usa arredondamento para baixo, credita o beneficiário e debita o clube vendedor com lançamentos pareados e `sourceRef` determinístico.
- Compras/vendas diretas, negociação aceita e mercado IA–IA liquidam pelo mesmo helper. Empréstimo não dispara a cláusula; save legado sem termos permanece sem cláusulas. Se o beneficiário não estiver presente no estado, manter o direito pendente em vez de descartá-lo.
- Retirar parcelamento 2x e bônus por jogos da negociação até haver regras completas de vencimento e liquidação; a proposta executável nesta fase é à vista.
- Validação: `npm.cmd test` (75/75), `npm.cmd run lint` e `npm.cmd run build` passaram. Testes adicionais cobrem configuração default, bps customizados e rejeição explícita de parcelas/bônus. O build ainda reporta avisos de `__dirname`, chunk acima de 500 kB e timing do plugin PWA; não tratados por não serem regressões desta mudança.
- Correção posterior da mesma frente: empréstimos agora retornam ao clube de origem ao fim das semanas contratadas, inclusive com snapshot para destinos externos; transferências AI–AI agora registram principal e sell-on separadamente no ledger, com refs determinísticos. O motor de partidas permaneceu intocado.

## 2027-01-01 — TopBar HUD PS5 (camada visual)
- Conceito de `D:\Prancheta\Random\Nova TopBar` fundido no header real do `GameShell.tsx` (sem componente solto/mockup, sem dados/estados/handlers novos).
- Indicador de vidro deslizante (desktop+mobile), entrada em cascata, tick de data, pulso no CONTINUAR e wash por estado derivado de dados reais (matchToday, aba Mercado, alerta de diretoria, último resultado via lastMatchId).
- CSS escopado em `src/styles/topbar-ps5.css`; fontes Barlow Condensed/JetBrains Mono via @fontsource (offline-first) em index.css. Badge de imprensa usa `ps5-mono` (guard anti-IA proíbe font-mono em TSX).
- Validado: tsc, build de produção e uiAntiAiGuard 7/7.

## 2027-01-01 — TopBar: troca total pelo frontend da Nova TopBar
- Substituicao total: header antigo (desktop+mobile, NAV_PILLARS visual, refs/indicador fundidos) removido do GameShell; entra o componente real Ps5TopBarHud/HudIcons/hudTopBarSpec do pacote Nova TopBar.
- Backend dele adaptado ao save: HUD_TAB_TO_SCREEN/screenToHudTab (abas do conceito <-> telas reais), cores do clube (clubPrimary/clubSecondary) no estado neutro, estado visual derivado de matchToday/alerta/ultimo resultado, badge real de imprensa, alerta de diretoria, CTA com 3 modos reais (DIA DE JOGO/CONTINUAR/FECHAR ano), +1d, delta de caixa e slots de utilidade (offline/PWA/salvar/pausa) preservados como props.
- Validado: tsc, build e uiAntiAiGuard 7/7.
## 2027-01-01 — TopBar PS5: utilidades fora da barra
- Dentro do TopBar PS5 ficam apenas clube à esquerda, as 7 abas no centro e dinheiro + data + +1d + CTA à direita. Os dois botões circulares antigos (salvar/ajustes) foram removidos de dentro da barra (utilitySlot nulo nas 3 montagens).
- Gravações e Ajustes/Pausa ganharam o dock flutuante ShellUtilityDock no canto inferior direito, fora do TopBar, com ícones no mesmo traço do HudIcons; o menu de pausa (Esc/P) continua com salvar, gravações, exportar, auditoria e configurações.
- Encoding: passadas em massa anteriores corromperam acentos em 20 arquivos; eles foram restaurados do HEAD (git limpo) e só o GameShell recebeu correções cirúrgicas de texto visível (AVANÇANDO, Gravações, Estádio (Ardósia · Padrão), Auto · PC/Celular). Auditoria final de mojibake real: 0 ocorrências em src.
## 2027-01-01 — TopBar PS5 compacta e centralizada
- Barra desktop reduzida de h-14 para h-11 (44px): abas h-8/texto 12px, data e CTA h-8, clube em nome 13px + subline 10px e escudo xs (22px) nas 3 montagens do GameShell. Objetivo: devolver espaço de tela ao Gabinete sem perder legibilidade.
- Centralização real: o container virou grid de 3 zonas (1fr/auto/1fr) em todo desktop, com a navegação justify-self-center; antes o grid só existia em 2xl e as abas ficavam empurradas para a esquerda. Indicador deslizante ajustado para top/bottom 0 na nova altura.
- Modo compacto (mobile) inalterado. Validado: tsc, build e uiAntiAiGuard 7/7.
## 2027-01-01 — Utilidades sem overlay
- O dock flutuante fixo no canto inferior direito sobrepunha cards e textos ao rolar; foi removido. Gravações e Ajustes agora vivem numa faixa no rodapé do conteúdo principal, dentro do fluxo de rolagem, com ícone + rótulo, separada por filete discreto.
- Nenhum elemento fixed/absolute das utilidades resta sobre a tela; o CSS do dock flutuante (.ps5-utility-dock) foi removido de topbar-ps5.css.
## 2027-01-01 — Validação visual da TopBar (1600/1366/1280/1024)
- Medição em navegador real (Chrome headless via DevTools): centro da navegação com offset 0px em todas as larguras; header 46px; sem overflow nas abas e sem corte no nome do clube.
- Modal de configurações validado ponta a ponta: botão Ajustes do rodapé (position static, no fluxo) abre o PRANCHETA PAUSA com Modo de Tela, Tema, Texto, nível dos rivais, volume e toggles.
- Reforço: nome/subline do clube usam truncate (elipse) em vez de nowrap para clubes longos em telas menores.

## 2027-01-01 — Overall calculado a partir dos atributos (inversão)
- Antes o overall era sorteado primeiro (âncora de reputação) e os atributos derivavam dele. Agora os atributos são a fonte única de verdade e o overall é uma média ponderada por posição, centralizada na escala histórica (faixa 45–96), em `src/game/playerOverall.ts` (`calculateOverall`, `withCalculatedOverall`, `applyAttributeDelta`).
- Geração (`worldGenerator.ts`, loader de packs em `src/data/packs/loader.ts`): a reputação/seed do pack ancora os ATRIBUTOS; potencial, valor de mercado e salário derivam do overall calculado. No loader, o overall do seed virou apenas âncora de geração.
- Evolução e bumps (`playerRollover.ts`, `clubLifeEngine.ts`): o delta entra primeiro nos atributos e o overall é recalculado; regras de delta por idade/minutos/nota/gols+assistências inalteradas.
- Editor de clube (`clubEditorEngine.ts`): editar o overall reconstrói os atributos na posição e o overall final é sempre o calculado.
- Migração (`migration.ts`): ao carregar save antigo, o overall gravado é substituído pelo calculado dos atributos salvos; o potencial é elevado quando ficaria abaixo do overall recalculado.
- Calibração: ajuste global `raw − 4` + ajuste por posição (GK +3, CM +4, CB −2, LB/RB −1) para igualar as médias por posição à faixa antiga — sem isso, CM ficava ~4 pontos abaixo e GK ~6 abaixo, o que quebrava seleção de comprador e parada por contrato expirando (overall ≥ 72).
- Validação: `tsc --noEmit --skipLibCheck`, suíte completa 324/324, uiAntiAiGuard 7/7 e build de produção.

## 2027-01-01 — Acordeão sem seleção de texto ao abrir (Mercado/Bosman)
- Ao clicar para abrir/fechar “Comparador Avançado e Mercado Raiz (Bosman e Empréstimos)” no Mercado, a tela inteira ficava selecionada (efeito Ctrl+A). A causa raiz é o arraste/seleção do navegador sobre o texto selecionável do conteúdo do acordeão ao montar no clique.
- Correção em `DeepAnalysisSection` (`src/components/ui/PranchetaUI.tsx`, usada por todos os acordeões de profundidade): o conteúdo aberto ganhou `select-none` (com exceção para inputs/textarea/contenteditable, que seguem selecionáveis) e o toggle limpa qualquer seleção com `removeAllRanges()` — abrir/fechar camada é gesto de navegação, nunca de leitura.
- Validado: `tsc --noEmit --skipLibCheck`, uiAntiAiGuard 7/7, teste do Mercado Raiz (evolutionPacks123) e conferência em navegador real (Chrome headless via DevTools): abrir/fechar alterna `aria-expanded` corretamente, conteúdo com `user-select: none` e seleção sempre zerada após o clique.
