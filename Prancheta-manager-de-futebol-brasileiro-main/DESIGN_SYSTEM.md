# Prancheta — Bíblia de Identidade Visual e Design System

Documento oficial de direção de arte, tipografia, geometria, cores e padrões de interface do **Prancheta**. Toda nova tela ou refatoração deve seguir rigorosamente estas regras para manter a identidade de manager de futebol profissional para PC/Steam (inspiração em transmissão esportiva limpa e consoles modernos) sem quebrar o responsivo mobile em paisagem.

---

## 1. Tipografia (Regra das 2 Fontes)

O sistema utiliza **estritamente 2 famílias tipográficas**:

1. **`Plus Jakarta Sans`** (`400`, `500`, `600`, `700`) — **Fonte universal de UI**
   - Aplicada em todo texto de interface: menus, rótulos, abas, botões, mensagens, notícias, tabelas, estatísticas e badges.
   - Todos os valores numéricos em UI e tabelas devem usar `font-variant-numeric: tabular-nums` (`tabular-nums`) para alinhamento perfeito de colunas e placares.
2. **`Barlow Condensed`** (`600`, `700`) — **Fonte editorial de destaque**
   - Uso estritamente restrito a:
     - **OVR** (nota geral de elenco/atleta em destaque)
     - **Placar** (jogos ao vivo, cards de pós-jogo e resultados)
     - **Saldo** (caixa disponível em destaque no painel)
     - **Posição em destaque** (ex.: `4º` no card de competições)
     - **Títulos de cena 3D e cabeçalhos de transmissão esportiva**

### Proibição Total de Fonte Monoespaçada
- **`IBM Plex Mono` e `font-mono` são proibidos na interface.**
- O token `--font-mono` é redirecionado globalmente para `"Plus Jakarta Sans", system-ui, sans-serif` com `font-variant-numeric: tabular-nums`, garantindo que nenhum componente legado volte a renderizar estética de terminal.

---

## 2. Escala Tipográfica Travada (6 Níveis)

| Nível | Token / Classe | Família | Tamanho | Peso | Altura de Linha | Uso |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Display / Placar** | `--text-score` / `font-display` | Barlow Condensed | `2.5rem` – `3.5rem` (`clamp`) | `700` | `1.05` | Placar de jogo, OVR hero, título de cena 3D |
| **2. Título de Painel** | `--text-xl` | Barlow Condensed / Plus Jakarta Sans | `1.375rem` – `1.75rem` | `700` | `1.15` | Título principal de competição, balanço, modal |
| **3. Subtítulo / Destaque** | `--text-lg` | Plus Jakarta Sans | `1rem` – `1.125rem` | `600–700` | `1.25` | Nome do técnico, títulos de notícia, seções |
| **4. Corpo Principal** | `--text-md` | Plus Jakarta Sans | `0.875rem` (`14px`) | `400–600` | `1.50` | Textos de leitura, diálogos, corpo de mensagens |
| **5. Tabela e Dados** | `--text-sm` | Plus Jakarta Sans (`tabular-nums`) | `0.75rem` – `0.8125rem` (`12–13px`) | `400–600` | `1.40` | Linhas de classificação, elenco, finanças, feed |
| **6. Rótulo / Metadado** | `--text-xs` | Plus Jakarta Sans (`tabular-nums`) | `0.625rem` – `0.6875rem` (`10–11px`) | `600` | `1.25` | Cabeçalhos de card, colunas de tabela, chips (`uppercase`, tracking `0.10em–0.14em`) |

---

## 3. Geometria, Raios e Densidade

### Raios de Borda
- **Cards principais:** `14px` (`--radius-card: 14px`)
- **Sub-cards e células internas:** `10px` (`--radius-subcard: 10px`)
- **Botões e controles:** `9px` (`--radius-control: 9px`)
- **Pílulas e chips:** `999px` (`--radius-pill: 999px`)

### Padding e Espaçamento
- **Desktop:** `16px` (`p-4`) interno em cards e painéis, espaçamento `16px` (`gap-4`) entre cards de grade.
- **Mobile paisagem:** `12px` (`p-3`) interno para maximizar área útil em viewports curtos (`<= 540px` de altura).
- **Grade 3×2 do Painel Principal:** todos os 6 cards devem manter altura e densidade visual equilibradas, sem blocos vazios ou sobras verticais desproporcionais.

---

## 4. Paleta de 3 Camadas

### Camada 1 — Fundo Base (Estádio Noturno)
- Fundo primário: `#060D1A` (`--color-bg-primary`)
- Fundo secundário: `#0A1424` (`--color-bg-secondary`)
- Vinheta atmosférica discreta verde-estádio no canto inferior direito (`rgba(16, 185, 129, 0.14)`).

### Camada 2 — Superfícies em Vidro Fosco
- Painel padrão: `rgba(13, 24, 42, 0.78)` a `rgba(13, 24, 42, 0.85)` com `backdrop-filter: blur(12px–14px)`
- Borda estrutural: `1px solid rgba(255, 255, 255, 0.08)`
- Separador horizontal interno: `1px solid rgba(255, 255, 255, 0.06)`
- Sub-célula interna: `rgba(255, 255, 255, 0.025)`

### Camada 3 — Texto e Acentos Semânticos
- Texto primário: `#F5F7FA` / `#FFFFFF`
- Texto secundário: `#B4C2D4` / `#8FA4BE`
- Texto inativo / discreto: `rgba(255, 255, 255, 0.45)`
- Positivo / Gramado / Clube do Usuário / G4: `#10B981`
- Atenção / Aviso / Empate / Cartões: `#F59E0B` / `#FFC53D`
- Perigo / Lesão / Crítico / Rebaixamento (Z4): `#EF4444`
- Informação / Pré-Libertadores / Destaque Editorial: `#6CC4F5`

---

## 5. Padrão EA FC / Console Clean (Tabelas e Classificação)

Toda tela de tabela classificatória e listagem competitiva segue a arquitetura **Console Clean**:

1. **Sub-navegação limpa em linha:** abas horizontais em texto puro sem caixas pesadas. Aba ativa em branco puro negrito (`text-white font-bold`); abas inativas em `text-white/45 hover:text-white/80`.
2. **Painel central em vidro fosco:** contêiner centralizado (`max-w-[1120px] mx-auto rounded-2xl bg-[#0D182A]/85 border border-white/[0.08] backdrop-blur-md`).
3. **Cabeçalho editorial:** ícone/escudo da competição + nome em negrito à esquerda; **ano da temporada** (ex.: `2026`) em fonte leve (`font-light`) à direita.
4. **Respiro de leitura:** linhas generosas (`h-12` / `py-3`), divisórias horizontais finíssimas (`border-b border-white/[0.06]`) e **zero caixas dentro de caixas**.
5. **Destaque do clube do usuário:** **estrela verde** ao lado do nome do clube, fundo sutil `bg-white/[0.06]` e texto branco puro; coluna `Pts` sempre em branco negrito `tabular-nums`.
6. **Faixas de zona integradas em linha:** separadores horizontais finos e centralizados entre posições (ex.: `Libertadores · Fase de Grupos`, `Pré-Libertadores`, `Sul-Americana`, `Zona de Rebaixamento`) no estilo *"Siguiente fase"*.
7. **Coluna `Próximo`:** coluna à direita exibindo o próximo adversário do clube na competição (ou `—` quando não houver partida agendada).

---

## 6. Regras Editoriais e de Texto

- **Proibição total do caractere `&` na UI:** nunca utilizar `&` em títulos, botões, abas, rótulos ou mensagens exibidas ao jogador. Substituir sempre por `e` (ex.: `Mensagens e Rede Social`, `Finanças e Mercado`). Strings provenientes de dados legados devem ser sanitizadas antes da renderização.
- **Português do Brasil natural e direto:** evitar jargões técnicos de aplicativo móvel ou termos em inglês desnecessários na navegação.
- **Sem cabeçalhos redundantes:** não repetir o nome do menu atual em banners gigantes no topo do conteúdo.
