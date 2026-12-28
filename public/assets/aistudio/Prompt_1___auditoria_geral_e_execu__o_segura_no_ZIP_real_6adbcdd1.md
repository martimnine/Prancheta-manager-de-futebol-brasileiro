# Prompt 1 — auditoria geral e execução segura no ZIP real

Você está trabalhando sobre o ZIP real e atual do Gestor FC 26 / Prancheta.

Não recrie o projeto. Não reescreva a aplicação inteira. Não remova funcionalidades existentes para simplificar. Antes de implementar, leia a estrutura, os tipos de domínio, os motores, os componentes, os testes, os DataPacks e o README.

## Objetivo

Produzir um diagnóstico técnico e de produto antes de alterar o código. O objetivo é descobrir o que está realmente funcional, o que é parcial, o que é mockup, o que está desconectado e o que está causando telas vazias ou decisões sem consequência.

## Auditoria obrigatória

Mapeie:

- entrada da aplicação;
- criação de carreira;
- carregamento de saves;
- perfil `fictional`;
- perfil `private-real`;
- clubes;
- jogadores;
- treinadores;
- seleções;
- ligas;
- competições;
- calendário;
- partidas;
- mercado;
- contratos;
- economia;
- staff;
- base;
- scouting;
- histórico;
- ranking;
- prêmios;
- cenas;
- áudio;
- 3D;
- PWA;
- mobile;
- Capacitor;
- Tauri;
- servidor;
- pagamentos sandbox;
- testes.

Para cada área, classifique como:

- funcional e conectado;
- funcional, mas incompleto;
- visual sem domínio;
- domínio sem interface;
- preparado, mas não utilizado;
- quebrado;
- bloqueado por dados;
- bloqueado por performance.

## Problemas prioritários

Investigue primeiro:

1. telas iniciais sem informações;
2. seleção de liga, clube e seleção;
3. criação de carreira com perfil privado;
4. mistura de dados fictícios e reais;
5. ações visuais que não alteram o estado;
6. eventos sem consequência;
7. calendário conflitante;
8. valores financeiros sem ledger;
9. saves antigos sem migração;
10. modelos 3D carregados cedo demais;
11. mobile em paisagem;
12. erros silenciosos.

## Regras de implementação

Depois da auditoria, implemente somente a primeira correção prioritária. Não faça uma alteração gigante sem checkpoints.

Toda alteração de domínio deve possuir teste. Toda alteração visual deve possuir estado vazio, estado de carregamento, estado de erro e fallback adequado.

A interface pode refatorar o layout inteiro quando necessário, mas deve preservar a lógica existente e reutilizar as funções do domínio.

## Verificação

Execute, conforme aplicável:

```bash
npm run lint
npm run build
npm test
npm run test:property
npm run test:long
npm run validate:world
npm run simulate:seasons
```

Se algum comando demorar, informe qual teste está executando. Não esconda um travamento com timeout sem explicar a causa.

## Relatório obrigatório

Entregue:

- mapa da arquitetura;
- lista de telas;
- lista de motores;
- lista de dados disponíveis;
- lista de telas vazias;
- lista de funcionalidades falsas ou incompletas;
- correção implementada;
- arquivos alterados;
- testes executados;
- resultado do build;
- pendências;
- risco da próxima etapa.
