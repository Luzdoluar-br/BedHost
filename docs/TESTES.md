# Testes

## Automatizados (rodados)

`npm test` roda 18 testes (`node:test`) sobre o núcleo e os contratos, **fora do Minecraft**:
armazenamento versionado (migração, corrupção, limite de tamanho), cargos e permissões (hierarquia, sobrescritas, ações fixas), configuração, registro da equipe (ordem, paginação, teto de tamanho), banimentos (expiração, ID inválido), histórico, fichas de jogador e busca sem acento, warps (validação e limites) e manifestos de módulo (válidos, inválidos, contrato futuro, módulo ausente).

Também rodam: `npm run check` (TypeScript estrito) e `npm run build` (reprodutível: dois builds geram o mesmo SHA-256).

## Jogo falso (rodado, 10/12)
`tests/barramento*.test.ts` carregam os `main.ts` reais de BedPanel, BedChat, BedBridge e BedNet **juntos** num jogo falso em memória (`tests/ajudantes/mc-falso.mjs`: relógio, script events, propriedades dinâmicas, jogadores falsos, serviço HTTP falso). Pegam: laço infinito de eventos, leitura do mundo antes do `worldLoad`, exceções em handlers, eventos grandes demais, e a cadeia Discord → BedNet → BedBridge → painel. **Não substituem o jogo**: formulários e visual não são exercitados.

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

## 2.0.0 (Central completa) - o que só dá para conferir no jogo
Os testes automáticos (`npm test`) cobrem as regras de cada sistema, mas **nada disto foi rodado dentro do Minecraft ainda**.

**Menus e visual**
- [ ] `/bedhost:painel` mostra o hub com até 10 categorias; cada uma abre o seu hub com a logo certa (Comunidade, Sistemas, Personalização, Integrações) e o botão Voltar.
- [ ] `/bedhost:menu` abre o menu do jogador com a logo da estrela. Jogador sem cargo consegue abrir; `/bedhost:painel` continua só para a equipe.
- [ ] Os atalhos `/bedhost:carteira`, `loja`, `kits`, `diaria`, `cla`, `homes`, `ticket` abrem a tela certa.

**Zaps, kits, diária, loja**
- [ ] Carteira: saldo 0; a equipe dá 100 Zaps; extrato mostra a movimentação; enviar 50 para outra conta (com taxa 10%: remetente paga 55, destinatário recebe 50).
- [ ] Criar kit com o inventário; resgatar com o rank certo; ver "em espera"; kit "uma vez" não repete; itens que não cabem caem aos pés.
- [ ] Recompensa diária: resgata o dia 1; segunda vez no mesmo dia recusa; no dia seguinte vale o dia 2 (mudar a data do PC ajuda).
- [ ] Loja: produto de kit e de rank (30 dias); cupom aplica desconto; sem saldo recusa e não perde Zaps; rank temporário some no prazo (a placa volta ao padrão em até 20 s depois de vencer).

**Clãs, eventos, missões, votações, atendimento**
- [ ] Clã: criar com uma conta, convidar a outra, aceitar, promover, expulsar, passar liderança, depositar/sacar, dissolver. A tag `bedhost:cla:<id>` aparece em `/tag @s list`.
- [ ] Evento: criar para daqui a 2 minutos, inscrever, ver o aviso, ver "começou", encerrar e premiar (Zaps chegam ao vencedor).
- [ ] Missão "matar zumbis": criar, matar, ver o aviso de concluída e o prêmio; depois de concluída não paga de novo no mesmo dia.
- [ ] Votação: criar, votar com 2 contas (o 2º voto da mesma conta é recusado), encerrar e ver o resultado no chat.
- [ ] Ticket: abrir com uma conta, equipe responde, jogador vê a resposta; fechar. Sugestão: votar e mudar o estado.

**Mundo e administração**
- [ ] Proteção do spawn: com a proteção ligada, um jogador sem cargo não quebra nem coloca bloco dentro do raio; Moderador+ consegue. Explosões sem destruir blocos; PvP desligado impede dano entre jogadores.
- [ ] Homes: definir, teleportar (espera 5 s; mexer cancela), apagar.
- [ ] Grupos: criar com cargo base Moderador e uma ação extra; colocar um jogador; ele passa a ver o painel e só as ações permitidas; apagar o grupo tira tudo.
- [ ] Cópias: criar, mexer em dados (dar Zaps), restaurar e ver os dados voltarem; criar mais de 3 mantém só as 3 últimas.
- [ ] Desempenho: TPS perto de 20 com o mundo parado; "Limpar itens soltos" pede confirmação e informa quantos removeu.
- [ ] Mensagens automáticas: aparecem no intervalo (mínimo 5 min); boas-vindas aparece ao entrar.
- [ ] Jogador de teste: Personalização > Jogador de teste cria um NPC com a placa do rank; "Remover todos" apaga. Prévia do chat mostra a linha com as cores.

**BedChat (precisa de "APIs Beta" ligadas)**
- [ ] Mensagem normal sai no formato do rank (com glyph se o RP estiver ativo). Sem Beta: aparece o aviso no log e o chat fica o do jogo.
- [ ] Prefixos `~`, `#`, `$`, `+`, `?`, `*` mandam só para quem deve receber; `*` só funciona para a equipe.
- [ ] `/bedchat:msg Fulano "oi"` e `/bedchat:r "ok"`; menção `@Fulano` destaca e toca som.
- [ ] Silenciar pelo painel (Moderação) impede de falar e avisa o jogador; passou o prazo, volta a falar.
- [ ] Filtro ligado censura/bloqueia; anti-spam barra a 6ª mensagem em poucos segundos; a equipe não é limitada.
- [ ] Personalização > Chat: mudar o formato global, por rank e por jogador reflete na hora.

**BedBridge + serviço (só servidor dedicado)**
- [ ] Sem `bridge_url`/`bridge_auth`: Integrações mostra "Faltam bridge_url e bridge_auth" e o log avisa.
- [ ] Com o serviço no ar: chat do jogo aparece no Discord; mensagem escrita no Discord aparece no jogo; entrar/sair aparecem no canal de eventos.
- [ ] Token errado no serviço: Integrações mostra "recusou o token". Serviço parado: "Sem conexão".
- [ ] Webhook de pagamento assinado entrega o produto uma vez; reenviar o mesmo pagamento não entrega de novo.

