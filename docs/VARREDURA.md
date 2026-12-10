# Varredura geral — 10/12/2026

Leitura do código inteiro (jogo, chat, ponte, serviço) em três papéis: **revisor** (bugs), **jogador** (jornada e abusos) e **Eric** (o cliente que recebe o produto). Nada abaixo foi visto rodando no Minecraft: tudo é leitura de código + testes automáticos (76 passam; 9 deles são novos e cobrem os bugs desta varredura).

## 1. Bugs reais encontrados e corrigidos

| # | Onde | Problema | Correção |
|---|---|---|---|
| 1 | Chat | Qualquer jogador conseguia escrever no canal da **equipe** (`$`) e no **VIP** (`+`); a equipe via a mensagem. | Canal da equipe só para equipe; VIP só para VIP/equipe, com aviso claro. |
| 2 | Kits | Itens que não empilham até 64 (espada, pérola de 16) davam erro ao criar o kit com o inventário e ao entregar: o item era pulado como "inválido". | Entrega e leitura respeitam o tamanho de pilha de cada item. |
| 3 | Loja | Kit com todos os itens inválidos cobrava os Zaps e "entregava" nada. | Devolve o dinheiro e avisa. |
| 4 | Loja / pagamento | Renovar VIP (30 dias) com 20 dias sobrando **perdia** os 20; comprar temporário sobre um rank permanente o **tirava**. | Mesma compra de rank soma ao tempo restante; permanente é preservado. |
| 5 | Ponte | A ponte confirmava o pagamento ao serviço antes de o BedPanel gravar. Painel fora do ar = **compra paga perdida**. | Novo evento `bedhost:entrega_ok`: só confirma depois que o painel guardou; senão reenvia a cada 15 s. |
| 6 | Serviço | Fila de pagamentos só em memória: um deploy/reinício perdia compras pagas e esquecia os ids (webhook repetido entregava de novo). | Fila e ids vistos gravados em disco (`DADOS_DIR`, gravação atômica). **Na hospedagem precisa de volume persistente.** |
| 7 | Serviço x jogo | O serviço aceitava ids de pagamento (curtos, com `.` ou `:`) que o jogo recusava: pagamento aceito, entrega nunca feita. | Mesmo formato nos dois lados (`A-Za-z0-9_-`, 4 a 64). |
| 8 | Zaps | A confirmação mostrava a taxa arredondada para cima, mas cobrava para baixo: enviar 1 Zap escapava da taxa. | Taxa sempre para cima. |
| 9 | Clãs | XP infinito: depositar e sacar o mesmo valor em loop dava XP a cada depósito. | O saque tira o XP do depósito. |
| 10 | Clãs | Convite de um clã dissolvido passava a valer para um clã **novo** que reaproveitou o id. | Convite só vale para clã criado antes dele. |
| 11 | Chat | Tag do clã levava até 20 s para aparecer depois de criar/entrar. | Sincroniza a cada 5 s. |
| 12 | Eventos | Premiar com 1º "(ninguém)" e 2º escolhido encerrava o evento sem vencedores, em silêncio. | Erro claro antes de encerrar. |
| 13 | Manifesto | Descrição do BedPanel ainda era a da versão 1.0. | Atualizada. |

Simulação extra: 6 jogadores × 3000 operações aleatórias de Zaps (valores negativos e zero incluídos) — saldo nunca negativo e `circulando = entrou − saiu` (gasto + taxa) sempre fecha.

## 2. Riscos e limites que ficaram (decisão ou trabalho futuro)

**Pagamento e segurança**
- Qualquer outro script do mundo pode mandar `bedhost:entrega` (só a origem "Server" passa; um jogador digitando `/scriptevent` não). A confiança é entre packs instalados: só instale packs de confiança.
- Webhook sem `criadoEm` não tem janela anti-replay (só a deduplicação por id, que agora persiste).
- Comprar um rank **diferente** do atual substitui (Ouro → Prata rebaixa). Política a definir com a BedHost.

**Jogo**
- Kits guardam só id e quantidade: **encantamentos, nome e durabilidade se perdem**.
- Missões: dá para farmar "minerar" colocando e quebrando o mesmo bloco; "jogar" conta AFK; "matar" conta mobs de farm.
- Proteção do spawn: "sem explosões" vale para o **mundo todo**; não cobre pistão, fogo nem dispenser.
- Backup: a fotografia é feita de uma vez; com milhares de chaves pode estourar o tempo do script. O "antes de restaurar" ocupa 1 das 3 vagas.
- Votações e tickets ficam em **uma** propriedade (limite ~30 mil caracteres): votação com centenas de votantes deixa de gravar; tickets antigos podem ser descartados.
- Silêncio, filtro e canais só valem para o chat do BedChat; `/tell`, `/msg`, `/me` do jogo passam por fora.
- `/bedchat:canais` lista o canal VIP para todos (mas agora o uso é barrado).
- O "Jogador de teste" usa `minecraft:npc`. Não confirmei que ele nasce em mundo sem Education; se falhar, o menu mostra o erro.
- Tudo em português fixo (sem tradução).

## 3. Jogador jogando (jornada)
1. Entra → recebe boas-vindas, aviso da diária e (se houver) convites de clã. ✔
2. Digita `/bedhost:menu` → hub com 10 botões. **Atrito:** é preciso saber o comando; não há item nem atalho para jogador.
3. Carteira: 0 Zaps. Para ganhar: diária (10 no 1º dia), missões e eventos — **mas servidor novo não tem missões, kits nem produtos**: loja e kits aparecem vazios.
4. Saldo só aparece dentro do menu (sem placar/HUD).
5. Tentativas de abuso testadas por simulação: transferir para si, valores negativos/zero/enormes, saldo insuficiente, taxa em valores pequenos, depositar/sacar no clã, convite velho, cupom vencido/esgotado — barradas.

## 4. Eric (cliente) recebendo isto
- **Instalação:** `.mcaddon` do BedPanel (comportamento + visual) funciona sozinho. BedChat precisa de "APIs Beta"; BedBridge precisa de servidor dedicado, Beta, permissão de rede e o serviço Node hospedado.
- **Primeira impressão:** painel azul bonito, mas **vazio**. Falta um "modelo pronto" (kit inicial, 3 missões, mensagens automáticas, produto VIP de exemplo).
- **Pergunta certa dele — pagamentos:** vender ranks/kits em servidor de Minecraft está sujeito às regras comerciais da Mojang/Microsoft (vantagens de jogo pagas). Vale a BedHost conferir isso antes de ligar a loja externa.
- **Dados:** ficam no mundo (propriedades dinâmicas). Backup do painel não copia blocos; o backup do mundo é com a hospedagem.
- **Suporte/licença:** licença ainda provisória (todos os direitos reservados); titularidade a definir por escrito.
- **Risco principal:** nada foi testado no jogo ainda. Checklist em `docs/TESTES.md`.

## 4b. Melhorias sugeridas (ordem)
1. Testar tudo no jogo e em servidor dedicado (BedBridge com Discord de teste).
2. "Conteúdo de exemplo" com um clique (kit, missões, avisos, produto).
3. Atalho para o jogador: item (relógio/bússola) que abre `/bedhost:menu` + saldo no placar.
4. Kits com encantamentos/nome (guardar mais do item).
5. Proteções contra farm de missão (cooldown por bloco, AFK).
6. Explosões só na área do spawn; mais proteções.
7. Votações/tickets em chaves separadas por item.
8. Tradução (en/es) se a BedHost atender fora do Brasil.
