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

## Assinatura e versão do APK — 2026-12-29
- O APK de release usa uma chave fixa, guardada só pelo Pablo e lida dos segredos `ANDROID_KEYSTORE_BASE64` e `ANDROID_KEYSTORE_PASSWORD` do GitHub Actions (PKCS12, alias `prancheta`). O workflow nunca gera chave: se faltar um segredo, o job do APK falha.
- A assinatura é feita por `scripts/assinar-apk.sh` com o `apksigner`, depois do Gradle, para que o build e as dependências não tenham acesso à senha. O script compara o certificado do APK pronto com o da chave e mostra só o SHA-256.
- `versionCode` é o número do run do workflow. Não renomear `.github/workflows/release.yml`: isso zera a contagem, e o Android recusa atualizar para um número menor.
- O instalador do Windows não depende da chave e fica só com o universo fictício.
- O APK v1.0.1 foi assinado com uma chave que não foi guardada. Quem o instalou precisa desinstalar uma vez, o que apaga os saves.
