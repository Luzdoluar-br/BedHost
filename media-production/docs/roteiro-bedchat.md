# Roteiro: BedChat 2.0: como funciona e como configurar na BedHosting

Grave a locução em `public/locucao-bedchat.mp3`. Cada bloco tem a duração em que a cena fica na tela; ajuste `segundos` em `src/videos/bedchat.ts` se a sua fala for maior ou menor.

## 00:00 · intro (12s)

O BedChat deixa o chat do servidor com a cara do seu servidor: rank, símbolo, canais, mensagens privadas e moderação.

## 00:12 · faz (24s)

Ele mostra o rank de cada jogador no chat, separa o chat em canais, permite mensagens privadas e menções, e traz filtro de palavras, antispam e silenciar jogadores.

## 00:36 · chat (11s)

Cada mensagem sai com o símbolo e a placa do rank, o nome na cor do rank, e o texto. Esse formato é totalmente configurável.

## 00:47 · beta (28s)

Antes de instalar, um aviso: o BedChat usa o evento de chat, que só existe nos recursos Beta. É preciso ligar Beta APIs nos experimentos do mundo. Na BedHosting, confirme com o suporte como fazer isso no seu mundo.

## 01:15 · instalar (36s)

Envie a pasta BedChat_BP para development_behavior_packs. No arquivo world_behavior_packs.json do mundo, acrescente o pack com a versão 2.0.0, e reinicie o servidor. O BedPanel precisa estar instalado antes.

## 01:51 · config (50s)

No painel, abra Integrações e depois BedChat. Deve aparecer instalado, com o estado ativo. Se aparecer sem resposta, revise os recursos Beta. Em Configurar o chat você escolhe o formato global, o formato por rank e por jogador, os canais e o histórico. No formato global, liga o chat, define o formato, as menções, as mensagens privadas e o envio ao Discord.

## 02:41 · filtros (34s)

No antispam, você define quantas mensagens cada jogador pode mandar numa janela de tempo, bloqueia repetições e excesso de maiúsculas, e liga o modo lento.

## 03:15 · vars (30s)

O formato usa variáveis: player é o nome, glyph e tag são o símbolo e a placa do rank, rankcolor é a cor, message é o texto, e clan, world e time completam as informações.

## 03:45 · comandos (30s)

Para mensagens privadas, use bedchat msg e bedchat r. A lista de canais aparece com bedchat canais. O prefixo antes da mensagem escolhe o canal, e para silenciar alguém, use o menu Integrações.

## 04:15 · limites (24s)

Dois limites: o silêncio e o filtro valem só para o chat do BedChat, e sem os recursos Beta, o chat continua o padrão do jogo.

## 04:39 · fecho (10s)

Chat configurado. No próximo vídeo, vamos ligar o servidor ao Discord com o BedBridge.

Duração total: 4 min 49 s
