# Prompt 7 — DataPacks, importação, licenças e editor

Trabalhe com a separação existente entre `fictional` e `private-real`.

## Perfis

O perfil `fictional` deve conter somente conteúdo distribuível e fictício.

O perfil `private-real` pode conter dados reais usados apenas para validação privada do usuário.

O código deve impedir vazamento entre os perfis, inclusive em:

- clubes;
- jogadores;
- seleções;
- ligas;
- nomes;
- escudos;
- uniformes;
- imagens;
- HTML;
- modelos;
- ratings;
- históricos.

O build público deve forçar o perfil fictício quando configurado para loja ou distribuição.

## Importação do Google Drive

Melhorar o importador para:

- percorrer subpastas sem limite artificial rígido;
- permitir limite configurável;
- retomar importação interrompida;
- armazenar cursor ou checkpoint;
- evitar baixar arquivo repetido;
- calcular hash;
- respeitar limite de tamanho;
- gerar relatório de quota;
- identificar HTML;
- identificar imagem;
- identificar escudo;
- identificar uniforme;
- identificar jogador;
- identificar técnico;
- identificar estádio;
- associar por nome normalizado;
- permitir aliases;
- registrar conflito de nomes;
- registrar origem do arquivo;
- registrar perfil de privacidade.

Não enviar conteúdo privado para serviço externo sem autorização explícita.

## Parser e proveniência

Preservar parser OpenFootball e registro de:

- fonte;
- URL;
- data de importação;
- licença;
- transformação aplicada;
- peso usado;
- confiança;
- versão do DataPack.

Ratings derivados devem informar fórmula e fontes autorizadas. Não copiar automaticamente ratings proprietários ou fazer scraping de fontes que proíbem isso.

## Validação

Validar:

- IDs duplicados;
- nomes vazios;
- clubes inexistentes;
- jogadores órfãos;
- posições inválidas;
- ausência de goleiro;
- elenco incompleto;
- competição sem clubes;
- competição sem calendário;
- seleção sem elegibilidade;
- asset sem licença;
- referências quebradas.

Gerar diagnóstico legível e fallback seguro.

## Editor interno

Criar editor para:

- clube;
- jogador;
- treinador;
- seleção;
- liga;
- competição;
- calendário;
- rivalidade;
- estádio;
- uniformes;
- escudos;
- ratings;
- histórico;
- fontes.

Implementar importação e exportação JSON/CSV/Football.TXT quando compatível.

## Critérios de aceitação

- perfil fictício nunca carrega real;
- importação é incremental;
- arquivos não são duplicados;
- conflitos são relatados;
- DataPack inválido não inicia carreira silenciosamente;
- fallback não apaga dados válidos;
- editor passa pelo validator;
- licença e origem acompanham o asset;
- testes cobrem isolamento, parser, importação e migração.
