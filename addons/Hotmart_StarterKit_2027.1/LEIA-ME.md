# Starter kit de DataPack Prancheta 2027.1

**Este material é um modelo preenchível, não um addon jogável de elencos e não deve ser anunciado como compatível com a versão pública atual.**

## Conteúdo

- `modelo-datapack-prancheta-2027.1.json`: DataPack de exemplo no formato aceito pelo importador do jogo. Traz somente quatro clubes, uma competição e atletas com nomes demonstrativos fictícios. Não contém a base privada 2027 nem os aliases gerados a partir dela.

## Limitação da versão atual

O build público (`store`) ainda oculta o gerenciador/importador de DataPacks e bloqueia a persistência de bases privadas. O arquivo pode ser usado em builds onde o importador está habilitado, mas **a compra de um addon Hotmart ainda não é validada nem ativada dentro do jogo**. Para vender um addon integrado, ainda é necessário habilitar e testar o fluxo público de importação/licença/compatibilidade no app. Não prometa que este arquivo funciona na versão pública até essa atualização ser entregue e testada em Android e Windows.

## Como preencher

1. Faça uma cópia do JSON e substitua todos os registros `Clube Modelo` e `Atleta Modelo` pelos dados que você tem direito de usar.
2. Mantenha IDs únicos para cada clube, atleta, membro da comissão e competição. Cada `competitionId`/`leagueId` de clube e cada `clubId` de atleta precisam apontar para um item existente no mesmo arquivo.
3. Para atleta livre, use `"clubId": null`. Use posições reconhecidas pelo jogo (`GK`, `CB`, `LB`, `RB`, `DM`, `CM`, `AM`, `LW`, `RW`, `ST`).
4. Para evitar elencos automáticos de fallback, cada clube deve ter pelo menos 23 atletas seniores, incluindo pelo menos dois goleiros. Caso contrário, o importador pode exibir avisos e, se a opção de fallback estiver ligada, completar o elenco.
5. Atualize temporada, região (`brasil`, `america_sul`, `europa` ou `mundo`), IDs das competições e os `clubIds` de cada competição. Só `mundo` deve reunir várias regiões quando esse for o objetivo do pacote.
6. No jogo, use o gerenciador de bases e importe o JSON em uma build que exponha esse recurso. Confira os avisos antes de ativar o pacote e teste uma carreira nova; saves existentes não devem ser usados como teste de importação.

## Direitos e distribuição

Os nomes, dados, escudos, marcas, imagens, ratings e demais materiais inseridos por quem preencher o arquivo precisam ter autorização adequada para o uso e a redistribuição pretendidos. A troca de nomes por aliases não concede direitos sobre os dados subjacentes. O campo `licenseNote` deve descrever a licença real do conteúdo preenchido, não copiar a nota demonstrativa do modelo sem revisá-la.
