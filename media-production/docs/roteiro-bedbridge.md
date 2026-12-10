# Roteiro: BedBridge 2.0: como funciona e como configurar na BedHosting

Grave a locução em `public/locucao-bedbridge.mp3`. Cada bloco tem a duração em que a cena fica na tela; ajuste `segundos` em `src/videos/bedbridge.ts` se a sua fala for maior ou menor.

## 00:00 · intro (12s)

O BedBridge liga o seu servidor ao Discord e entrega compras confirmadas, como kits e ranks.

## 00:12 · faz (24s)

Ele leva o chat e os eventos do jogo ao Discord, traz as mensagens do Discord para o jogo, e entrega kits ou ranks quando um pagamento é confirmado, sem perder nada se o servidor cair.

## 00:36 · diagrama (34s)

O BedBridge cuida da fila. Quem fala com a internet é o BedNet. Do outro lado, um pequeno serviço em Node conversa com o Discord e com a plataforma de pagamentos.

## 01:10 · instalar (36s)

Envie as pastas BedBridge_BP e BedNet_BP para development_behavior_packs, acrescente os dois no world_behavior_packs.json, e reinicie. O BedNet é explicado no próximo vídeo.

## 01:46 · servico (40s)

O serviço roda fora do jogo. Copie o arquivo de exemplo para .env e preencha o token do serviço, o token do seu bot do Discord e os canais. Use HTTPS e guarde a pasta de dados num volume persistente. Nunca mostre esses tokens.

## 02:26 · pagamentos (34s)

Para pagamentos, crie o produto na Loja do painel. No arquivo .env, ligue o código da plataforma ao produto, e configure o segredo. A plataforma chama o webhook de pagamento, com assinatura. Compras repetidas são ignoradas.

## 03:00 · testar (22s)

No painel, em Integrações, BedBridge, veja se a ponte está conectada, a latência e o Discord. Atualizar confere de novo. Use enviar mensagem de teste e confira o canal. Aqui, no mundo de teste, a ponte está com problema porque o serviço ainda não foi ligado.

## 03:22 · limites (26s)

Importante: o BedBridge precisa de servidor dedicado, do BedNet e do serviço rodando. Comprar um rank diferente substitui o atual, e os recursos Beta precisam estar ligados.

## 03:48 · fecho (10s)

Agora falta conectar a rede. No próximo vídeo, o BedNet.

Duração total: 3 min 58 s
