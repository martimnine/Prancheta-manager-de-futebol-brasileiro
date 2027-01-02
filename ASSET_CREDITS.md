# Créditos e Licenças de Assets — Prancheta

Este documento registra a procedência e a licença de cada grupo de assets empacotados no projeto, separando rigorosamente os assets distribuíveis do perfil `fictional` dos assets privados do perfil `private-real`.

## 1. Pacote Público / Fictício (`fictional`)

| Asset / Pacote | Categoria | Autor / Origem | Licença | Uso |
|---|---|---|---|---|
| Identidade Visual Direção Estádio (`public/assets/aistudio/*.jpeg`) | Imagens 2D | Prancheta Studio (Acervo Original) | Própria (`own`) | Logo, fundos de estádio, vestiário, CT, coletiva, escudos e troféus fictícios |
| Telas de Referência Stitch (`public/assets/aistudio/*.html`) | Referência UI | Prancheta Studio | Própria (`own`) | Convertidas em componentes React/TypeScript |
| Motor Sonoro em Camadas (`src/audio/soundEngine.ts`) | Áudio | Prancheta Studio (Síntese Web Audio API) | Própria (`own`) | Ambiente de estádio, torcida, ataque, gol, apito e interface |
| Barlow Condensed, Plus Jakarta Sans | Tipografia | Fontsource / SIL OFL | Aberta (OFL) | Tipografia oficial (regra das 2 fontes) empacotada localmente para PWA offline |
| PranchetaIcons (`src/components/game/PranchetaIcons.tsx`) | Ícones UI | Prancheta Studio | Própria (`own`) | Biblioteca autoral de ícones esportivos SVG (zero `lucide-react`) |
| Taças 3D originais (`public/assets/models/trophies/*.glb`) | Modelos 3D | Prancheta Studio (autoria em Blender) | Própria (`own`) | Taças procedurais por competição existente; sem escudos oficiais nem patrocínio |

## 2. Biblioteca Privada do Usuário (`private-real`)

- **Google Drive (Pasta privada conectada pelo usuário)**:
  - Licenciamento: `private-drive` (uso exclusivamente privado/local).
  - Isolamento: nunca incluído no perfil `fictional`, nunca redistribuído automaticamente e armazenado apenas no cache offline local (IndexedDB) após autenticação explícita do usuário.

## 3. Política de Bloqueio Automático

O verificador de licenças (`src/assets/licenseRegistry.ts`) aprova automaticamente apenas `own`, `cc0` e `cc-by` (com registro obrigatório neste arquivo) para o pacote público, mantendo `cc-by-sa` em revisão pendente e bloqueando `cc-nc`, `cc-nd`, `gpl` e `unknown`.
