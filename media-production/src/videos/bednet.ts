import type { VideoDef } from "../tipos";

export const bednet: VideoDef = {
  id: "bednet",
  titulo: "BedNet 2.0: como funciona e como configurar na BedHosting",
  blocos: [
    { id: "intro", segundos: 12, tipo: "intro", titulo: "BedNet 2.0", sub: "A conexão de rede do BedBridge", legenda: "O BedNet é a peça de rede do BedHost: ele faz as chamadas pela internet para o serviço do BedBridge." },
    { id: "porque", segundos: 28, tipo: "pontos", titulo: "Por que ele existe", itens: ["É o único pack que usa a rede do Minecraft (server-net)", "O BedBridge, o BedChat e o BedPanel carregam em qualquer mundo", "Só chama as rotas do serviço, nada mais", "Só funciona em servidor dedicado"], legenda: "Os módulos de rede do Minecraft só existem em servidor dedicado. Por isso, só o BedNet os usa. Assim, o BedPanel, o BedChat e o BedBridge carregam em qualquer mundo, e o BedNet só é instalado onde há servidor dedicado." },
    { id: "instalar", segundos: 32, tipo: "passos", titulo: "Instalar o BedNet", sub: "Painel da BedHosting → Arquivos", passos: [
      { texto: "Envie a pasta BedNet_BP para:", codigo: "development_behavior_packs/BedNet_BP" },
      { texto: "Em world_behavior_packs.json, acrescente:", codigo: '{ "pack_id": "dc1d6fec-a077-4bc7-aa89-364b7ad0157a", "version": [2, 0, 0] }' },
    ], print: "bednet-arquivos.png", legenda: "Envie a pasta BedNet_BP para development_behavior_packs e acrescente o pack ao world_behavior_packs.json, com a versão 2.0.0." },
    { id: "permissao", segundos: 38, tipo: "passos", titulo: "Permitir o módulo de rede", sub: "Arquivo config/default/permissions.json", passos: [
      { texto: "Abra config/default/permissions.json e confira se @minecraft/server-net está na lista." },
      { texto: "Se não estiver, acrescente em allowed_modules:", codigo: '"allowed_modules": [\n  "@minecraft/server",\n  "@minecraft/server-admin",\n  "@minecraft/server-net"\n]' },
      { texto: "Mantenha os outros módulos que já estão na lista." },
    ], legenda: "O jogo só libera o módulo de rede se o arquivo config, default, permissions.json permitir. Confira se server-net está em allowed modules. Se não estiver, acrescente, e mantenha os outros módulos que já estão lá." },
    { id: "config", segundos: 42, tipo: "passos", titulo: "Endereço e senha do serviço", sub: "Pasta config/<uuid do BedNet>", passos: [
      { texto: "Crie a pasta com o identificador do BedNet:", codigo: "config/dc1d6fec-a077-4bc7-aa89-364b7ad0157a/" },
      { texto: "variables.json (endereço, sem segredo):", codigo: '{ "bridge_url": "https://seu-servico.exemplo" }' },
      { texto: "secrets.json (a senha do serviço):", codigo: '{ "bridge_auth": "Bearer <o mesmo BRIDGE_TOKEN do .env>" }' },
      { texto: "Reinicie o servidor." },
    ], legenda: "Dentro de config, crie uma pasta com o identificador do BedNet. Nela, o arquivo variables.json leva o endereço do seu serviço, e o secrets.json leva a senha, que é a palavra Bearer seguida do mesmo token do serviço. Reinicie o servidor." },
    { id: "verificar", segundos: 16, tipo: "clipe", titulo: "Conferir", sub: "Gravado no jogo: Painel → Integrações → BedBridge", arquivo: "bedbridge-status.mp4", inicio: 7, rodape: "Rede (BedNet): presente = carregou. Ausente = o pack não carregou", legenda: "No painel, em Integrações, BedBridge, a linha Rede, BedNet mostra se o módulo carregou. Neste mundo de teste o BedNet não está instalado, então aparece ausente, com a explicação em vermelho. Com ele instalado e o serviço no ar, aparece presente e a ponte conectada. Se aparecer recusa do token, confira o secrets.json." },
    { id: "seguranca", segundos: 28, tipo: "pontos", cor: "claro", titulo: "Segurança", itens: ["O token fica só em secrets.json: nunca no chat, no Discord ou no git", "O BedNet só chama as rotas /mc/saude, /mc/eventos, /mc/pendentes e /mc/ack", "Use sempre HTTPS no endereço do serviço", "Se o token vazar, gere outro nos dois lados"], legenda: "Cuidados: o token fica só no arquivo secrets.json, nunca no chat ou em repositórios. O BedNet só chama quatro rotas do serviço. Use sempre HTTPS, e se o token vazar, gere outro nos dois lados." },
    { id: "fecho", segundos: 10, tipo: "fecho", titulo: "BedNet", sub: "BedPanel · BedChat · BedBridge · BedNet", legenda: "Pronto. Com os quatro módulos instalados, o seu servidor tem painel, chat personalizado e ligação com o Discord." },
  ],
};
