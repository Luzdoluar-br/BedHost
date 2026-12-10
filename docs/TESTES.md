# Testes

## Automatizados (rodados)

`npm test` roda 18 testes (`node:test`) sobre o núcleo e os contratos, **fora do Minecraft**:
armazenamento versionado (migração, corrupção, limite de tamanho), cargos e permissões (hierarquia, sobrescritas, ações fixas), configuração, registro da equipe (ordem, paginação, teto de tamanho), banimentos (expiração, ID inválido), histórico, fichas de jogador e busca sem acento, warps (validação e limites) e manifestos de módulo (válidos, inválidos, contrato futuro, módulo ausente).

Também rodam: `npm run check` (TypeScript estrito) e `npm run build` (reprodutível: dois builds geram o mesmo SHA-256).

## Dentro do Minecraft (NÃO executados ainda)

A camada `jogo/` (formulários, eventos, comando, item) depende do jogo e **não foi exercitada em uma partida real** por quem a escreveu. Antes de publicar, alguém precisa conferir, num mundo de teste:

- [ ] O mundo abre com os dois packs ativos, sem erro de script no log de conteúdo.
- [ ] `/give @s bedhost:painel` entrega o item com o ícone azul; usar o item abre o painel.
- [ ] `/bedhost:painel` abre o painel; um jogador sem cargo recebe a recusa.
- [ ] Operador abre como Dono; `/tag NOME add bedhost:moderador` dá acesso reduzido ao painel.
- [ ] Jogadores: lista online, busca (com acento), perfil com tempo e posição.
- [ ] Advertir mostra aviso e título ao jogador; expulsar e banir derrubam o jogador; o banido não consegue entrar de novo; o ban de 1 hora vence.
- [ ] Moderador **não** consegue punir outro moderador nem o Dono.
- [ ] Mundo: hora, clima, spawn (só no Overworld), warps (criar, teleportar entre dimensões, apagar).
- [ ] Administração: configurações salvam; trocar uma permissão altera o menu; o registro lista as ações; diagnóstico abre.
- [ ] Visual: o menu aparece azul, com cabeçalho, logo, ícones nos botões, rolagem quando a lista é grande e destaque ao passar o mouse/toque; o botão X fecha; o texto não corta nem sobrepõe.
- [ ] Visual (hub): no Painel, Jogadores, Moderação, Mundo e Administração a logo aparece no centro, os botões nos dois lados, as linhas ligam cada botão ao centro e pulsam suavemente; botões respondem ao toque; o texto de uma linha fica centralizado acima. Se algo ficar torto, anotar qual menu e o tamanho da tela.
- [ ] Visual: com `/tag @s add bedhost:visual_off` (ou o toggle nas configurações) o menu volta ao padrão e continua funcionando.
- [ ] Com o chat aberto, o painel aparece ao fechá-lo.
- [ ] Reiniciar o mundo mantém banimentos, warps, fichas e configurações.

Marque aqui apenas o que foi realmente conferido, com a data e o nome de quem testou.

## 1.1.0 (fase 1)
- [ ] Visão geral: abre pela primeira vez no hub principal; números batem com o jogo (online, recorde); a central de atenção mostra a denúncia aberta.
- [ ] `/bedhost:denunciar` com outra conta: escolhe o jogador, escreve o motivo, recebe confirmação; a equipe online recebe o aviso no chat.
- [ ] Denúncias no painel: abrir, resolver e rejeitar; aparece na auditoria; "Já analisadas" lista as encerradas.
- [ ] Limites: a 4ª denúncia aberta e a repetida ao mesmo alvo em menos de 10 min são recusadas com mensagem clara.
- [ ] Entradas e saídas: entrar e sair mostra as linhas + / - com o nome certo.
- [ ] Reiniciar o servidor mantém recorde, denúncias e entradas/saídas (persistência).
- [ ] Logos dos menus: cada menu em hub mostra a sua no centro — Painel (raio B), Jogadores (constelação), Moderação (escudo), Mundo (ilhota), Administração (engrenagem); todas pulsam e ficam na frente das linhas.

## 1.2.0 (BedRanks)
- [ ] Painel > Ranks: lista os 8 exemplos com a etiqueta colorida ao lado do nome e a contagem de jogadores.
- [ ] As etiquetas (DONO, CEO, ADM...) aparecem **legíveis** e coloridas, não como quadradinho. Se aparecer quadrado: conferir se o BedPanel_RP está ativo no mundo e no seu perfil.
- [ ] Criar rank: nome, cor, etiqueta, prefixo; a pré-visualização mostra como fica; nome repetido e nome com 1 letra são recusados com mensagem.
- [ ] Editar, duplicar, subir/descer na hierarquia; o rank padrão (Jogador) não sobe, não desce e não apaga.
- [ ] Perfil de um jogador > Alterar rank: a placa de nome sobre a cabeça muda na hora (com outra conta olhando); sair e entrar mantém.
- [ ] Apagar um rank usado por alguém: pede confirmação, e quem tinha volta ao padrão.
- [ ] Configurações: desligar "Mostrar o rank sobre a cabeça" devolve o nome normal; desligar "Usar etiquetas" tira só a etiqueta.
- [ ] Hierarquia: um Administrador (sem ser Dono) não consegue dar um rank acima do dele nem mexer em quem tem rank acima.
- [ ] Reiniciar o mundo mantém ranks, ordem e quem tem qual rank.
- [ ] `/tag @s list` mostra `bedhost:rank:<id>` para quem tem rank (usado pelo BedChat no futuro).

