# Prancheta — Design System 2.0 (Estádio Editorial)

Documento oficial de direção de arte, arquitetura de informação, superfícies, tipografia, estados e biblioteca de primitivos do **Prancheta**. Toda tela nova ou refatoração deve seguir rigorosamente este padrão para entregar a identidade de um manager de futebol profissional para PC/Steam (inspirado em transmissão esportiva limpa e consoles modernos) sem perder a ergonomia touch-first no mobile em paisagem (`844×390`).

---

## 1. Arquitetura de 3 Camadas (Zero Remoção de Profundidade)

O Prancheta **nunca remove profundidade de simulação para parecer simples**. Em vez disso, organiza toda tela em **3 camadas progressivas de leitura e ação**:

| Camada | Objetivo | Tempo de Leitura | O que exibe |
| :--- | :--- | :--- | :--- |
| **Camada 1 — Entendimento rápido** | Responder "como estou e o que importa agora?" | **3 segundos** | Síntese visual calma: próximo jogo, estado do clube, alertas críticos e indicadores com história (`StoryKpiCard`, `NarrativeBanner`). Zero ruído de tabelas secundárias abertas por padrão. |
| **Camada 2 — Decisão clara** | Permitir a ação principal do treinador sem ambiguidade | **Imediato** | Controles primários contextuais (`StateButton`, `SubTabStrip`), impactos legíveis e motivos claros quando uma ação estiver indisponível (`disabledReason`). |
| **Camada 3 — Análise detalhada** | Revelar profundidade tática, estatística e histórica completa | **1 clique** | Tabelas avançadas, splits, histórico financeiro, atributos granulares e logs técnicos encapsulados em `DeepAnalysisSection` ou acionados por `DepthLayerToggle` (`"Análise detalhada"`). |

### Regra de Ouro da Profundidade
- Nenhum dado avançado do simulador é descartado. Ele sai do caminho da **Camada 1** e mora a **1 clique** na **Camada 3**, mantendo a leitura principal calma sem sacrificar controle estratégico.

---

## 2. As 4 Camadas Calmas de Superfície

Em vez de empilhar bordas brilhantes e caixas dentro de caixas, o Design System 2.0 usa **4 degraus sutis de profundidade** com bordas calmas (`rgba(255, 255, 255, 0.07)`):

| Camada | Token CSS | Hex (Estádio) | Classe Base | Uso |
| :--- | :--- | :--- | :--- | :--- |
| **1. Arena** | `--surface-arena` | `#050A13` | `body` | Fundo base do estádio com luz radial na cor do clube (`--club-primary` a `10–12%`) e grade quase imperceptível (`0.012`). |
| **2. Painel** | `--surface-panel` | `#0B1526` | `.p-surface` / `.stadium-panel` | Cards padrão, tabelas, blocos de leitura e listas. |
| **3. Protagonista (Hero)** | `--surface-hero` | `#101E36` | `.p-surface-hero` / `.stadium-panel-hero` | Card de destaque principal da tela (ex.: Próxima Partida), com filete superior `2px solid var(--club-primary)` e aura discreta. |
| **4. Elevado** | `--surface-elevated` | `#152542` | `.p-surface-elevated` | Popovers, controles ativos, itens em hover e sub-blocos interativos. |

### Atmosfera e Bordas
- **Luz do clube:** `--club-primary` respira suavemente no topo (`10–12%` de opacidade) e no filete dos cards protagonistas.
- **Bordas calmas:** `--border-calm: rgba(255, 255, 255, 0.07)` em repouso e `--border-calm-hover: rgba(255, 255, 255, 0.14)` em hover.
- **Retrocompatibilidade garantida:** `.stadium-panel`, `.stadium-panel-hero`, `.stadium-subcard`, `.broadcast-topbar`, `.glass-pill`, `.hud-divider`, `.btn-confirm`, `.btn-action`, `.btn-danger`, `.focus-ring`, `.touch-target` e temas `[data-theme="light"]` / `[data-theme="dark"]` permanecem 100% compatíveis.

---

## 3. Tipografia (Regra das 2 Fontes e 5 Níveis Travados)

O sistema utiliza **estritamente 2 famílias tipográficas**:

1. **`Plus Jakarta Sans`** (`400`, `500`, `600`, `700`) — Fonte universal de UI, leitura, tabelas e controles.
2. **`Barlow Condensed`** (`600`, `700`) — Fonte editorial restrita a placares, OVR, saldos de destaque, posição em evidência e títulos de seção/cena.

### Proibição Total de Fonte Monoespaçada
- **`IBM Plex Mono` e `font-mono` são estritamente proibidos.**
- Todo número, tabela, placar, saldo e cronômetro usa `tabular-nums` com `Plus Jakarta Sans` ou `Barlow Condensed`.

### Escala Tipográfica Travada (5 Níveis)

| Nível | Papel | Família | Tamanho | Peso | Uso |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Display / Placar** | Herói numérico | `Barlow Condensed` (`tabular-nums`) | `2.25rem` – `3.5rem` | `700` | Placar ao vivo, OVR protagonista, saldo principal |
| **2. Título de Seção** | Cabeçalho editorial | `Barlow Condensed` | `1.25rem` – `1.625rem` | `700` | `SectionHeader`, nome da competição, título de modal |
| **3. Subtítulo / Manchete** | Hierarquia de card | `Plus Jakarta Sans` | `0.875rem` – `1rem` | `600–700` | Manchetes de `NarrativeBanner`, nome do técnico, subseções |
| **4. Corpo e Dados** | Leitura e tabelas | `Plus Jakarta Sans` (`tabular-nums`) | `0.75rem` – `0.875rem` | `400–600` | Tabelas, notícias, histórico, linhas de `StoryKpiCard` |
| **5. Rótulo / Metadado** | Micro-identificação | `Plus Jakarta Sans` (`tabular-nums`) | `0.625rem` – `0.75rem` | `600` | Eyebrows, colunas de tabela, `StatusPill` (`uppercase`, tracking `0.10em–0.12em`) |

---

## 4. Os 6 Estados Obrigatórios de Componente

Todo componente interativo do Prancheta deve implementar explicitamente os **6 estados**:

1. **Repouso (Default):** superfície calma (`--surface-panel`), borda `--border-calm`.
2. **Hover:** transição rápida de `120ms` (`--ease-prancheta`), elevação suave de fundo e borda `--border-calm-hover` (`.p-interactive`).
3. **Foco (Keyboard Focus):** anel de foco visível de `2px` em `--color-info` com `outline-offset: 2px` (`.focus-ring` / `.p-interactive:focus-visible`).
4. **Ativo / Toque (Active):** resposta tátil imediata `scale(0.98)` ao pressionar.
5. **Selecionado (Selected):** classe `.p-selected` com filete lateral/borda em `--club-primary` e fundo tingido a `12%`.
6. **Desabilitado (Disabled):** classe `.p-disabled` com opacidade `45%`, `cursor: not-allowed` e **`disabledReason` explícito** (tooltip ou legenda curta explicando por que a ação está bloqueada).

### Estados Semânticos Complementares
- **Sucesso / Positivo:** `.p-state-success` (verde `#22C55E` / `#10B981`)
- **Atenção / Alerta:** `.p-state-warning` (âmbar `#FFC53D`)
- **Erro / Crítico:** `.p-state-error` (vermelho `#F87171`)

---

## 5. Regra "Zero Número Órfão" (Dados → História)

Nenhum indicador numérico pode aparecer isolado sem significado humano para o treinador:

- **Proibido:** exibir apenas `68%` ou `R$ 12,4M` solto em um card.
- **Obrigatório:** todo KPI carrega **rótulo + valor (`tabular-nums`) + 1 linha contextual de história** (ex.: `"Folha controlada — sobra margem para 1 titular"` ou `"3 vitórias seguidas colocaram o clube no G4"`).
- Utilize `StoryKpiCard` para indicadores e `NarrativeBanner` para transformar estado numérico em manchete acionável.

---

## 6. Microinterações com Função

Curva oficial: `--ease-prancheta: cubic-bezier(0.22, 1, 0.36, 1)`.

- **`.prancheta-screen-enter`** (`180ms`): entrada sutil entre telas sem salto brusco.
- **`.p-delta-pop`** (`300ms`, `@keyframes pranchetaDeltaPop`): destaque imediato para variação de saldo no HUD ou evolução de OVR.
- **`.p-goal-flash`** (`650ms`, `@keyframes pranchetaGoalFlash`): flash perimetral sutil na cor do clube em momento de gol.
- **`.p-depth-reveal`** (`180ms`, `@keyframes pranchetaDepthReveal`): abertura limpa da Camada 3 (`DeepAnalysisSection`).
- **Acessibilidade e Economia:** todas as animações são automaticamente desativadas sob `[data-reduce-motion="true"]`, `[data-economy="true"]`, `[data-economy-mode="true"]` e `prefers-reduced-motion: reduce`.

---

## 7. Mapa de Primitivos (`src/components/ui/PranchetaUI.tsx`)

Todos os primitivos são tipados, responsivos para Desktop e Mobile Paisagem (`844×390`), livres de `lucide-react` (usam apenas `PranchetaIcons`) e livres de `font-mono`.

| Componente | Camada | Função | Props Principais |
| :--- | :--- | :--- | :--- |
| **`SubTabStrip<T>`** | Camada 2 | Barra horizontal editorial de sub-abas com sublinhado `2px` em `--club-primary`, contador opcional e rolagem por toque sem scrollbar (`min-h-[38px]`). | `items`, `activeId`, `onChange`, `rightSlot?` |
| **`SectionHeader`** | Camada 1 | Cabeçalho enxuto de tela ou seção em `Barlow Condensed` sem banners gigantes redundantes. | `title`, `subtitle?` / `story?`, `eyebrow?`, `badge?`, `rightSlot?` |
| **`NarrativeBanner`** | Camada 1 | Faixa editorial "Dados → História" com barra esquerda `2px` semântica e ação opcional. | `tone`, `eyebrow?`, `headline`, `detail?`, `action?` |
| **`StoryKpiCard`** | Camada 1 | Indicador compacto com valor `Barlow Condensed tabular-nums` e história obrigatória (Zero Número Órfão). | `label`, `value`, `story`, `badge?`, `delta?`, `tone?`, `onClick?`, `ctaLabel?`, `disabled?`, `disabledReason?` |
| **`StatusPill`** | Camada 1 | Pílula compacta de estado com `tabular-nums` e ponto semântico opcional. | `tone`, `size?`, `dot?`, `children` |
| **`StateButton`** | Camada 2 | Botão unificado com os 6 estados (`primary`, `action`, `match`, `ghost`, `danger`). | `variant`, `size`, `selected?`, `disabled?`, `disabledReason?`, `icon?`, `rightIcon?` |
| **`EmptyStateCard`** | Camada 1 | Estado vazio editorial com explicação humana e CTA opcional. | `title`, `description`, `eyebrow?`, `icon?`, `actionLabel?`, `onAction?` |
| **`DeepAnalysisSection`** | Camada 3 | Gatilho limpo `"Análise detalhada"` com contagem/badge e expansão suave para revelar dados avançados em 1 clique. | `title?`, `summary?`, `count?`, `badge?`, `defaultOpen?`, `open?`, `onOpenChange?`, `children` |
| **`DepthLayerToggle`** | Camada 3 | Botão compacto independente para alternar a Camada 3 em cabeçalhos ou barras de filtro. | `open`, `onToggle`, `label?`, `count?`, `disabled?`, `disabledReason?` |

---

## 8. Geometria, Padrão Console Clean e Responsividade

### Raios e Densidade
- **Cards principais:** `14px` (`--radius-card`) no desktop; `11px` em mobile paisagem (`<= 540px` de altura).
- **Sub-cards e células:** `10px` (`--radius-subcard`); `8px` em mobile paisagem.
- **Controles e botões:** `9px` (`--radius-control`).
- **Pílulas e chips:** `999px` (`--radius-pill`).

### Padrão Console Clean para Tabelas e Classificações
1. Sub-navegação limpa em linha (`SubTabStrip`).
2. Painel central calmo com linhas generosas (`h-11` / `h-12`) e divisórias finíssimas (`rgba(255, 255, 255, 0.06)`).
3. Destaque do clube comandado com fundo sutil, estrela verde e coluna `Pts` em branco negrito `tabular-nums`.
4. Faixas de zona integradas em linha (Libertadores, Sul-Americana, Z4) sem caixas pesadas.

### Regras Editoriais e Anti-IA Invioláveis
- **Zero `lucide-react`:** todos os ícones vêm exclusivamente de `src/components/game/PranchetaIcons.tsx`.
- **Zero `font-mono`:** toda métrica usa `tabular-nums`.
- **Zero `&` visível na UI:** sempre usar `e` em textos, títulos, abas e botões (ex.: `Finanças e Mercado`).
- **Zero cabeçalho redundante:** nunca repetir o nome do menu lateral em banners gigantes no topo do conteúdo.
- **Barra superior fina estilo broadcast:** Escudo, Nome do Clube, Posição, Data/Rodada, Saldo e botão Continuar/Dia de Jogo.
