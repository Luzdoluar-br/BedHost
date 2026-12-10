import type { VideoDef } from "../tipos";

export const bedchat: VideoDef = {
  id: "bedchat",
  titulo: "BedChat 2.0: como funciona e como configurar na BedHosting",
  blocos: [
    { id: "intro", segundos: 12, tipo: "intro", titulo: "BedChat 2.0", sub: "Chat com rank, canais e filtro", legenda: "O BedChat deixa o chat do servidor com a cara do seu servidor: rank, símbolo, canais, mensagens privadas e moderação." },
    { id: "faz", segundos: 24, tipo: "pontos", titulo: "O que ele faz", itens: ["Mostra símbolo, placa e cor do rank ao lado do nome", "Canais por prefixo: global, local, clã, equipe, VIP, ajuda", "Mensagens privadas e menções", "Filtro de palavras, anti-spam e modo lento", "Silenciar jogadores com prazo"], legenda: "Ele mostra o rank de cada jogador no chat, separa o chat em canais, permite mensagens privadas e menções, e traz filtro de palavras, antispam e silenciar jogadores." },
    { id: "chat", segundos: 11, tipo: "clipe", titulo: "Como fica no jogo", sub: "Gravado no jogo, com os símbolos reais de rank", arquivo: "bedchat-chat.mp4", inicio: 19, zoom: 2, rodape: "Formato padrão: {glyph} {tag} {rankcolor}{player} » {message}", legenda: "Cada mensagem sai com o símbolo e a placa do rank, o nome na cor do rank, e o texto. Esse formato é totalmente configurável." },
    { id: "beta", segundos: 28, tipo: "passos", titulo: "Antes de instalar: recursos Beta", passos: [
      { texto: "O BedChat usa o evento de chat, que só existe nos recursos Beta do Minecraft." },
      { texto: "Ligue \"Beta APIs\" nos experimentos do mundo." },
      { texto: "Na BedHosting, confirme com o suporte como ligar os experimentos no seu mundo." },
    ], legenda: "Antes de instalar, um aviso: o BedChat usa o evento de chat, que só existe nos recursos Beta. É preciso ligar Beta APIs nos experimentos do mundo. Na BedHosting, confirme com o suporte como fazer isso no seu mundo." },
    { id: "instalar", segundos: 36, tipo: "passos", titulo: "Instalar o BedChat", sub: "Painel da BedHosting → Arquivos", passos: [
      { texto: "Envie a pasta BedChat_BP para:", codigo: "development_behavior_packs/BedChat_BP" },
      { texto: "Em worlds/<seu mundo>/world_behavior_packs.json, acrescente:", codigo: '{ "pack_id": "958ef5e9-420e-4165-b426-4c93bfbf5b40", "version": [2, 0, 0] }' },
      { texto: "Reinicie o servidor. O BedPanel precisa estar instalado." },
    ], print: "bedchat-arquivos.png", legenda: "Envie a pasta BedChat_BP para development_behavior_packs. No arquivo world_behavior_packs.json do mundo, acrescente o pack com a versão 2.0.0, e reinicie o servidor. O BedPanel precisa estar instalado antes." },
    { id: "config", segundos: 50, tipo: "clipe", titulo: "Conferir e configurar o chat", sub: "Gravado no jogo: Painel → Integrações → BedChat → Configurar o chat", arquivo: "bedchat-config.mp4", rodape: "Deve aparecer \"Instalado\" e o estado \"ativo\"", legenda: "No painel, abra Integrações e depois BedChat. Deve aparecer instalado, com o estado ativo. Se aparecer sem resposta, revise os recursos Beta. Em Configurar o chat você escolhe o formato global, o formato por rank e por jogador, os canais e o histórico. No formato global, liga o chat, define o formato, as menções, as mensagens privadas e o envio ao Discord." },
    { id: "filtros", segundos: 34, tipo: "navegar", titulo: "Anti-spam e modo lento", sub: "Reprodução fiel da tela", papel: "chat", rotulos: ["Anti-spam"], legenda: "No antispam, você define quantas mensagens cada jogador pode mandar numa janela de tempo, bloqueia repetições e excesso de maiúsculas, e liga o modo lento." },
    { id: "vars", segundos: 30, tipo: "pontos", titulo: "Variáveis do formato", itens: ["{player}  nome do jogador", "{glyph} {tag}  símbolo e placa do rank", "{rankcolor} {prefix}  cor e prefixo do rank", "{message}  o texto · {clan}  tag do clã", "{world} {time}  mundo e hora"], legenda: "O formato usa variáveis: player é o nome, glyph e tag são o símbolo e a placa do rank, rankcolor é a cor, message é o texto, e clan, world e time completam as informações." },
    { id: "comandos", segundos: 30, tipo: "passos", titulo: "Comandos e canais", passos: [
      { texto: "Mensagem privada e resposta:", codigo: "/bedchat:msg Nome texto      /bedchat:r texto" },
      { texto: "Lista dos canais que você pode usar:", codigo: "/bedchat:canais" },
      { texto: "Prefixos: ! global · ~ local · # clã · $ equipe · + VIP · ? ajuda" },
      { texto: "Silenciar: Painel → Integrações → BedChat → Silenciar jogador" },
    ], legenda: "Para mensagens privadas, use bedchat msg e bedchat r. A lista de canais aparece com bedchat canais. O prefixo antes da mensagem escolhe o canal, e para silenciar alguém, use o menu Integrações." },
    { id: "limites", segundos: 24, tipo: "pontos", cor: "claro", titulo: "Limites", itens: ["Silêncio e filtro valem só no chat do BedChat, não em /tell e /msg do jogo", "Sem os recursos Beta, o chat continua o do jogo", "O canal da equipe é só da equipe; o VIP, só para VIP"], legenda: "Dois limites: o silêncio e o filtro valem só para o chat do BedChat, e sem os recursos Beta, o chat continua o padrão do jogo." },
    { id: "fecho", segundos: 10, tipo: "fecho", titulo: "BedChat", sub: "Próximo vídeo: BedBridge", legenda: "Chat configurado. No próximo vídeo, vamos ligar o servidor ao Discord com o BedBridge." },
  ],
};
