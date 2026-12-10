import type { VideoDef } from "../tipos";

export const bedbridge: VideoDef = {
  id: "bedbridge",
  titulo: "BedBridge 2.0: como funciona e como configurar na BedHosting",
  blocos: [
    { id: "intro", segundos: 12, tipo: "intro", titulo: "BedBridge 2.0", sub: "Discord e pagamentos", legenda: "O BedBridge liga o seu servidor ao Discord e entrega compras confirmadas, como kits e ranks." },
    { id: "faz", segundos: 24, tipo: "pontos", titulo: "O que ele faz", itens: ["Chat do jogo no Discord e do Discord no jogo", "Entradas, saídas e eventos no canal do Discord", "Entrega de kit ou rank quando um pagamento é confirmado", "Fila com confirmação: nada se perde se o painel cair"], legenda: "Ele leva o chat e os eventos do jogo ao Discord, traz as mensagens do Discord para o jogo, e entrega kits ou ranks quando um pagamento é confirmado, sem perder nada se o servidor cair." },
    { id: "diagrama", segundos: 34, tipo: "diagrama", titulo: "As peças", sub: "Quatro partes, cada uma com uma função", nos: [
      { nome: "BedChat", sub: "chat do jogo", x: 120, y: 300 }, { nome: "BedBridge", sub: "fila e entregas", x: 600, y: 300 }, { nome: "BedNet", sub: "rede (servidor dedicado)", x: 1080, y: 300, tracejado: true },
      { nome: "Serviço Node", sub: "fora do jogo", x: 1080, y: 600, tracejado: true }, { nome: "Discord", sub: "e pagamentos", x: 1500, y: 600, tracejado: true },
    ], setas: [{ de: [450, 360], para: [600, 360] }, { de: [930, 360], para: [1080, 360] }, { de: [1245, 440], para: [1245, 600] }, { de: [1410, 660], para: [1500, 660] }], rodape: "O BedBridge não usa rede: ele pede ao BedNet. Por isso carrega em qualquer mundo.", legenda: "O BedBridge cuida da fila. Quem fala com a internet é o BedNet. Do outro lado, um pequeno serviço em Node conversa com o Discord e com a plataforma de pagamentos." },
    { id: "instalar", segundos: 36, tipo: "passos", titulo: "Instalar no jogo", sub: "Painel da BedHosting → Arquivos", passos: [
      { texto: "Envie BedBridge_BP e BedNet_BP para:", codigo: "development_behavior_packs/" },
      { texto: "Em world_behavior_packs.json, acrescente os dois:", codigo: '{ "pack_id": "47d6065a-b72f-4dcb-a933-eefbab4cc8b7", "version": [2,0,0] }\n{ "pack_id": "dc1d6fec-a077-4bc7-aa89-364b7ad0157a", "version": [2,0,0] }' },
      { texto: "Reinicie o servidor. BedPanel e BedChat já devem estar instalados." },
    ], legenda: "Envie as pastas BedBridge_BP e BedNet_BP para development_behavior_packs, acrescente os dois no world_behavior_packs.json, e reinicie. O BedNet é explicado no próximo vídeo." },
    { id: "servico", segundos: 40, tipo: "passos", titulo: "O serviço Node", sub: "Roda fora do jogo (services/bedbridge)", passos: [
      { texto: "Copie .env.example para .env e preencha:", codigo: "BRIDGE_TOKEN=<texto longo e aleatório, 24+ caracteres>\nDISCORD_TOKEN=<token do seu bot>\nDISCORD_CHAT_CHANNEL=<id do canal de chat>\nDISCORD_EVENTS_CHANNEL=<id do canal de eventos>" },
      { texto: "Inicie o serviço:", codigo: "npm install  &&  npm start" },
      { texto: "Use HTTPS e um volume persistente para a pasta de dados (DADOS_DIR)." },
    ], legenda: "O serviço roda fora do jogo. Copie o arquivo de exemplo para .env e preencha o token do serviço, o token do seu bot do Discord e os canais. Use HTTPS e guarde a pasta de dados num volume persistente. Nunca mostre esses tokens." },
    { id: "pagamentos", segundos: 34, tipo: "passos", titulo: "Pagamentos", passos: [
      { texto: "No painel: Sistemas → Loja → crie o produto (kit ou rank)." },
      { texto: "No .env, ligue o código da plataforma ao produto:", codigo: 'PRODUTOS={"vip-30d":"vip-30-dias"}\nPAYMENT_SECRET=<segredo combinado com a plataforma>' },
      { texto: "A plataforma chama o webhook, assinado em HMAC:", codigo: "POST /webhook/pagamento   (cabeçalho X-Assinatura)" },
    ], legenda: "Para pagamentos, crie o produto na Loja do painel. No arquivo .env, ligue o código da plataforma ao produto, e configure o segredo. A plataforma chama o webhook de pagamento, com assinatura. Compras repetidas são ignoradas." },
    { id: "testar", segundos: 22, tipo: "clipe", titulo: "Testar", sub: "Gravado no jogo: Painel → Integrações → BedBridge", arquivo: "bedbridge-status.mp4", rodape: "Use \"Enviar mensagem de teste ao Discord\" e confira o canal", legenda: "No painel, em Integrações, BedBridge, veja se a ponte está conectada, a latência e o Discord. Atualizar confere de novo. Use enviar mensagem de teste e confira o canal. Aqui, no mundo de teste, a ponte está com problema porque o serviço ainda não foi ligado." },
    { id: "limites", segundos: 26, tipo: "pontos", cor: "claro", titulo: "O que você precisa saber", itens: ["Precisa de servidor dedicado, BedNet e o serviço Node rodando", "Webhook sem data não tem proteção de repetição além do id", "Comprar um rank diferente substitui o atual", "Os recursos Beta precisam estar ligados"], legenda: "Importante: o BedBridge precisa de servidor dedicado, do BedNet e do serviço rodando. Comprar um rank diferente substitui o atual, e os recursos Beta precisam estar ligados." },
    { id: "fecho", segundos: 10, tipo: "fecho", titulo: "BedBridge", sub: "Próximo vídeo: BedNet", legenda: "Agora falta conectar a rede. No próximo vídeo, o BedNet." },
  ],
};
