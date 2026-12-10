import type { VideoDef } from "../tipos";

export const bedpanel: VideoDef = {
  id: "bedpanel",
  titulo: "BedPanel 2.0: como funciona e como configurar na BedHosting",
  blocos: [
    { id: "intro", segundos: 12, tipo: "intro", titulo: "BedPanel 2.0", sub: "Administração dentro do Minecraft", legenda: "O BedPanel é o addon principal do BedHost: um painel de administração dentro do jogo, para donos e equipe de servidores Bedrock." },
    { id: "faz", segundos: 26, tipo: "pontos", titulo: "O que ele faz", itens: ["Jogadores e moderação: advertir, expulsar, banir com prazo", "Ranks e cargos, com símbolo e placa no chat", "Economia em Zaps, kits, recompensa diária e loja", "Clãs, eventos, missões, votações e tickets", "Mundo, cópias de segurança e ajuda dentro do jogo"], legenda: "Ele reúne moderação, ranks, economia, clãs, eventos e ferramentas do mundo num só menu, e cada pessoa só vê o que o seu cargo permite." },
    { id: "enviar", segundos: 36, tipo: "passos", titulo: "Instalar (1/2): enviar os arquivos", sub: "Painel da BedHosting → Arquivos", passos: [
      { texto: "No painel da BedHosting, abra Arquivos." },
      { texto: "Envie a pasta BedPanel_BP para:", codigo: "development_behavior_packs/BedPanel_BP" },
      { texto: "Envie a pasta BedPanel_RP para:", codigo: "development_resource_packs/BedPanel_RP" },
    ], print: "bedpanel-arquivos.png", legenda: "Primeiro, no painel da BedHosting, abra a aba Arquivos. Envie a pasta BedPanel_BP para development_behavior_packs, e a BedPanel_RP para development_resource_packs." },
    { id: "ativar", segundos: 40, tipo: "passos", titulo: "Instalar (2/2): ativar no mundo", sub: "Arquivos do mundo → worlds/<nome do mundo>", passos: [
      { texto: "Em world_behavior_packs.json, acrescente:", codigo: '{ "pack_id": "d8481c83-9144-416b-ba77-1f99f82b3a4e", "version": [2, 0, 0] }' },
      { texto: "Em world_resource_packs.json, acrescente:", codigo: '{ "pack_id": "546acd95-600e-4c4f-a991-4eda84dbf4a6", "version": [2, 0, 0] }' },
      { texto: "Reinicie o servidor pelo painel." },
    ], legenda: "Depois, no arquivo do seu mundo, em worlds, acrescente os dois packs: o de comportamento em world_behavior_packs.json, e o visual em world_resource_packs.json, sempre com a versão exata. Reinicie o servidor." },
    { id: "acesso", segundos: 30, tipo: "passos", titulo: "Primeiro acesso", passos: [
      { texto: "Entre no jogo e, no console do servidor, torne-se operador:", codigo: "op SeuNome" },
      { texto: "A equipe abre o painel com:", codigo: "/bedhost:painel" },
      { texto: "Jogadores comuns usam o menu simples:", codigo: "/bedhost:menu" },
    ], legenda: "Entre no jogo e se torne operador pelo console. Quem é operador abre como Dono. A equipe usa barra bedhost dois pontos painel, e os jogadores usam barra bedhost dois pontos menu." },
    { id: "menu", segundos: 32, tipo: "clipe", titulo: "O painel principal", sub: "Gravado no jogo: Painel → Personalização → Ranks e etiquetas", arquivo: "bedpanel-hub.mp4", legenda: "Este é o painel, como o dono o vê. São dez áreas. Passe o mouse e o botão se ilumina. Entrando em Personalização, você encontra Ranks e etiquetas, onde cada cargo tem símbolo, placa e cor, do mais alto ao mais baixo." },
    { id: "cargos", segundos: 34, tipo: "duas", titulo: "Cargo e rank não são a mesma coisa", sub: "Reprodução fiel das telas · o cargo define o que cada pessoa vê", itens: [{ papel: "dono", rotulos: [], rotulo: "Dono: 10 áreas" }, { papel: "ajudante", rotulos: [], rotulo: "Ajudante: menos áreas" }], rodape: "Rank = aparência no chat. Para dar cargo: /tag Nome add bedhost:moderador", legenda: "Veja a diferença: o dono vê todas as áreas, o ajudante vê menos. O cargo define o acesso. Já o rank é só a aparência no chat. Para dar um cargo, use o comando tag, com bedhost dois pontos moderador, por exemplo." },
    { id: "areas", segundos: 28, tipo: "clipe", titulo: "Sistemas: economia, kits e loja", sub: "Gravado no jogo: Painel → Sistemas → Loja", arquivo: "bedpanel-sistemas.mp4", rodape: "Personalização: ranks, mensagens automáticas e chat", legenda: "Em Sistemas ficam a economia em Zaps, os kits, a recompensa diária e a loja, onde você cria os produtos, os cupons e acompanha as compras. Em Personalização, ficam os ranks, as mensagens automáticas e o chat." },
    { id: "backup", segundos: 26, tipo: "clipe", titulo: "Antes de mexer: faça uma cópia", sub: "Gravado no jogo: Painel → Administração → Cópias de segurança", arquivo: "bedpanel-copia.mp4", legenda: "Em Administração, abra Cópias de segurança e crie uma cópia agora, antes de mudar configurações importantes. O Diagnóstico e Módulos instalados mostram se tudo carregou." },
    { id: "limites", segundos: 28, tipo: "pontos", cor: "claro", titulo: "O que você precisa saber", itens: ["Kits guardam só item e quantidade: encantamentos se perdem", "Missões de minerar podem ser farmadas colocando e quebrando blocos", "Proteção contra explosões vale para o mundo todo", "O jogador de teste pode não funcionar em alguns mundos"], legenda: "Alguns limites. Kits não guardam encantamentos. Missões de minerar podem ser abusadas. A proteção contra explosões vale para o mundo inteiro. E o jogador de teste pode não funcionar em alguns mundos." },
    { id: "fecho", segundos: 10, tipo: "fecho", titulo: "BedPanel", sub: "Próximo vídeo: BedChat", legenda: "Pronto: o BedPanel está instalado. No próximo vídeo, vamos configurar o BedChat." },
  ],
};
