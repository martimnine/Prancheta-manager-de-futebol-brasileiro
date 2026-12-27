# Decisão de plataforma — Prancheta

**Projeto:** Prancheta  
**Status:** decisão oficial de produto e arquitetura  
**Data:** 2026-12-27  
**Público:** Antigravity, Manus e colaboradores do projeto

## 1. Decisão principal

A Prancheta não será desenvolvida como um jogo de navegador.

As plataformas finais do produto serão:

1. **Android**, distribuído como APK.
2. **PC**, distribuído como programa desktop, começando pelo Windows.

O navegador poderá ser usado apenas como ambiente auxiliar para desenvolvimento, prototipagem, testes visuais e debug. Ele não é a plataforma final do produto.

Toda decisão nova de arquitetura, interface, persistência, performance e distribuição deve considerar Android e PC como destinos oficiais.

## 2. Definição do produto

> **A Prancheta é um manager de futebol brasileiro para Android e PC, com carreira profunda, partidas interativas e experiência offline-first.**

O jogador deve poder iniciar uma carreira, avançar temporadas, simular partidas, gerenciar elenco, salvar o progresso e continuar jogando sem depender de conexão constante com a internet.

A aplicação deve funcionar como software instalado no dispositivo. O jogador não deve precisar abrir um navegador para acessar a carreira principal.

## 3. Objetivos de plataforma

### Android

A versão Android deve priorizar:

- instalação por APK;
- compatibilidade com celulares e tablets;
- uso em orientação retrato e paisagem quando adequado;
- navegação com toque;
- botões grandes e áreas de interação confortáveis;
- operação com uma mão nas telas principais;
- consumo moderado de memória e bateria;
- funcionamento offline;
- salvamento local confiável;
- importação e exportação de saves;
- áudio, vibração e notificações nativas quando fizerem sentido.

### PC

A versão para PC deve priorizar:

- programa instalável para Windows;
- janela redimensionável;
- tela cheia;
- suporte a mouse e teclado;
- atalhos de teclado nas áreas adequadas;
- melhor aproveitamento de telas grandes;
- acesso simples aos arquivos de save;
- funcionamento offline;
- consumo de memória controlado;
- possibilidade futura de suporte a outras plataformas desktop.

## 4. Arquitetura aprovada

A arquitetura deve separar o núcleo do jogo dos adaptadores de plataforma.

```text
Núcleo compartilhado
├── Domínio de futebol
├── Simulação de partidas
├── Carreira e calendário
├── Mercado e contratos
├── Finanças
├── Desenvolvimento de jogadores
├── IA dos clubes
├── Histórico
├── Save/load
└── Testes

Interface compartilhada
├── Dashboard
├── Elenco
├── Tática
├── Matchday
├── Mercado
├── Finanças
├── Diretoria
├── Notícias
└── Configurações

Adaptadores de plataforma
├── Android APK
│   ├── armazenamento
│   ├── notificações
│   ├── vibração
│   ├── áudio
│   └── compartilhamento de arquivos
└── PC Windows
    ├── sistema de arquivos
    ├── atalhos
    ├── janela e tela cheia
    ├── notificações
    └── importação/exportação
```

O núcleo não deve importar APIs específicas do navegador, Android ou Windows. O núcleo deve depender de interfaces abstratas. Cada plataforma implementa essas interfaces.

## 5. Stack recomendada

### Núcleo e interface

- **TypeScript:** linguagem principal do domínio, simulação e contratos.
- **React:** interface compartilhada.
- **Vite:** ambiente de desenvolvimento e build da interface.
- **CSS responsivo:** layouts para toque, mouse, teclado, retrato, paisagem e telas grandes.

O uso de React e Vite não significa que o produto final será um site. Eles serão usados como tecnologias internas para construir a interface que será empacotada como aplicação nativa.

### Android

- **Capacitor:** empacotamento da aplicação como APK Android.
- Plugins nativos somente quando necessários.
- APIs nativas acessadas por adaptadores, sem espalhar chamadas específicas pela interface.

### PC

- **Tauri:** empacotamento da aplicação como programa desktop.
- Integração com sistema de arquivos e janela por meio de comandos controlados.
- Evitar dependência de Electron enquanto o projeto não tiver uma necessidade concreta que justifique o custo maior.

### Persistência

- SQLite local como direção para o armazenamento persistente.
- Camada de repositórios independente da interface.
- Migrations versionadas.
- Exportação e importação de saves.
- Backup local antes de migrações importantes.
- Compatibilidade entre versões do save.

`localStorage`, IndexedDB e `sql.js` podem continuar sendo usados durante a transição ou em protótipos, mas não devem ser tratados como a arquitetura definitiva da versão instalada.

## 6. Regra de offline-first

A carreira principal deve funcionar sem conexão com a internet.

Ações que devem funcionar offline:

- iniciar carreira;
- avançar dia;
- simular partidas;
- alterar tática;
- treinar jogadores;
- negociar dentro da simulação local;
- gerenciar finanças;
- salvar e carregar carreira;
- consultar histórico;
- exportar save.

Serviços online, caso existam no futuro, devem ser complementares. A ausência de internet não pode apagar ou bloquear a carreira principal.

## 7. Regras de design de interface

A interface deve ser compartilhada, mas não precisa ser idêntica em todos os dispositivos.

### Android

- priorizar toque;
- reduzir tabelas muito largas;
- usar cards, abas e painéis deslizantes;
- mostrar informação progressiva;
- usar controles acessíveis com uma mão;
- permitir modo retrato para ações rápidas;
- permitir modo paisagem para tática e partidas quando melhorar a leitura.

### PC

- aproveitar telas maiores;
- permitir múltiplos painéis quando houver espaço;
- usar hover apenas como complemento;
- oferecer atalhos sem tornar o mouse obrigatório;
- permitir tabelas e comparações mais densas;
- preservar a mesma lógica de navegação e os mesmos dados.

A interface deve evitar que a versão mobile seja apenas uma versão reduzida da versão de PC. Os dois destinos devem compartilhar o mesmo domínio e os mesmos contratos, mas a composição visual pode ser adaptada.

## 8. Partidas nas plataformas finais

A Prancheta não deve tentar reproduzir um jogo de futebol 3D completo como PES ou FIFA.

A direção aprovada é uma partida de manager interativa:

- simulação minuto a minuto;
- campo 2D ou visualização tática leve;
- eventos importantes;
- substituições;
- alterações táticas;
- instruções de beira de campo;
- momentum explicável;
- narração contextual;
- relatório pós-jogo;
- modos instantâneo, destaques e ao vivo.

A partida deve funcionar bem em Android com hardware modesto e em PC sem exigir GPU dedicada.

O motor de simulação deve ficar no núcleo compartilhado. A apresentação da partida pode ter adaptações de densidade e animação por plataforma.

## 9. Performance

### Requisitos gerais

- simulação sem travar a interface;
- carregamento progressivo de assets;
- uso controlado de memória;
- salvamento seguro após ações importantes;
- recuperação após fechamento inesperado;
- ausência de dependência de conexão para o loop principal.

### Android

- usar worker ou mecanismo equivalente para simulações maiores;
- oferecer modo econômico;
- limitar animações em dispositivos fracos;
- reduzir uso de áudio e assets quando necessário;
- evitar processamento contínuo quando o jogo estiver em segundo plano.

### PC

- permitir simulação de temporadas longas;
- aproveitar mais memória quando disponível sem exigir configuração avançada;
- permitir atalhos para avanço rápido;
- manter logs e diagnósticos acessíveis para suporte.

## 10. Arquivos, saves e dados

Os saves devem ter:

```text
gameVersion
rulesVersion
simulationVersion
dataPackVersion
saveId
careerId
seed
createdAt
updatedAt
```

O jogador deve poder:

- salvar em slots;
- criar backup;
- exportar arquivo;
- importar arquivo;
- recuperar backup anterior;
- saber a versão do save;
- receber mensagem clara quando um save for incompatível.

No Android, o sistema deve respeitar as regras de armazenamento do sistema operacional. No PC, o jogo pode oferecer uma pasta de saves acessível ao usuário, sem depender de caminhos fixos espalhados pelo código.

## 11. Distribuição

### Android

O primeiro formato de distribuição é APK. A estrutura deve permitir futuramente gerar outros formatos Android sem reescrever o jogo.

### PC

O primeiro destino é Windows. A aplicação deve ser empacotada como programa instalável ou executável distribuível.

A distribuição inicial pode ser manual. Um instalador, atualização automática ou loja oficial só deve ser adicionado quando o fluxo de atualização estiver definido.

## 12. O navegador no projeto

O navegador pode continuar sendo usado para:

- visualizar telas durante o desenvolvimento;
- testar componentes;
- executar debug;
- validar layouts rapidamente;
- executar testes de domínio;
- gerar builds intermediárias.

O navegador não deve ser tratado como:

- plataforma final;
- requisito de login para jogar;
- fonte obrigatória de dados;
- mecanismo principal de persistência;
- ambiente necessário para simular uma partida;
- destino principal de distribuição.

## 13. O que não fazer

- Não projetar o loop principal como uma aplicação web dependente de servidor.
- Não colocar regras de jogo dentro de APIs específicas do navegador.
- Não depender apenas de `localStorage` para saves importantes.
- Não exigir conexão para iniciar ou continuar uma carreira offline.
- Não criar uma interface de PC que seja apenas um layout mobile esticado.
- Não criar uma interface Android que seja apenas uma tabela de desktop comprimida.
- Não começar um motor 3D de partida antes de validar a experiência 2D interativa.
- Não introduzir serviços online sem definir o comportamento offline.
- Não espalhar chamadas Capacitor ou Tauri por componentes de jogo.

## 14. Roadmap técnico de plataforma

### Fase 1 — Preparação do núcleo

- separar simulação de APIs de interface;
- definir interfaces de persistência;
- criar versionamento de save;
- remover dependências desnecessárias de data e hora do sistema;
- validar avanço de carreira offline;
- manter testes de domínio independentes de plataforma.

### Fase 2 — Empacotamento Android

- adicionar Capacitor;
- criar projeto Android;
- configurar ícone, nome e orientação;
- validar armazenamento local;
- validar APK em aparelhos reais;
- testar retorno do app após suspensão;
- testar save, exportação e importação.

### Fase 3 — Empacotamento PC

- adicionar Tauri;
- configurar janela e tela cheia;
- criar integração de arquivos;
- validar atalhos;
- testar saves em diferentes locais;
- criar build para Windows;
- medir memória e tempo de inicialização.

### Fase 4 — Adaptação de UX

- ajustar navegação mobile;
- ajustar navegação desktop;
- criar modo retrato e paisagem quando necessário;
- revisar telas de partida;
- otimizar tabelas e relatórios;
- criar preferências por plataforma.

### Fase 5 — Distribuição

- definir identidade visual do aplicativo;
- definir processo de atualização;
- preparar documentação de instalação;
- criar diagnóstico de suporte;
- estabelecer política de backup e restauração.

## 15. Critério de aceitação da plataforma

A decisão de plataforma será considerada implementada quando:

- o jogo abrir como aplicativo instalado no Android;
- o jogo abrir como programa no Windows;
- uma carreira puder ser iniciada sem navegador;
- uma partida puder ser simulada sem internet;
- o save puder ser carregado após fechar o aplicativo;
- Android e PC usarem o mesmo núcleo de regras;
- as telas se adaptarem ao método de entrada de cada plataforma;
- o usuário puder exportar e importar seu save;
- uma falha de atualização não destruir o save original;
- o navegador não for necessário para jogar.

## 16. Instrução para o Antigravity

Trate este documento como uma decisão oficial do projeto.

Ao planejar ou implementar qualquer funcionalidade, considere:

1. O destino final é Android APK e programa para PC.
2. O navegador é apenas ambiente auxiliar de desenvolvimento.
3. O jogo principal deve funcionar offline.
4. O núcleo de simulação deve ser compartilhado.
5. Recursos nativos devem ficar atrás de adaptadores.
6. A interface pode se adaptar por plataforma sem duplicar regras.
7. Não iniciar desenvolvimento de gameplay 3D antes de validar a partida 2D interativa.
8. Mudanças arquiteturais devem ser registradas no `PROJECT_MEMORY.md`.

Esta decisão corrige qualquer documentação anterior que trate a Prancheta como produto de navegador.
