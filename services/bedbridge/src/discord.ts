/** Ligação com o Discord. O serviço só conhece esta interface; os testes usam o adaptador falso. */
export interface AdaptadorDiscord {
  /** Estado da conexão. */
  conectado(): boolean;
  /** Envia ao canal de chat (tipo "chat") ou de eventos (os demais). */
  enviar(tipo: string, texto: string): Promise<void>;
  /** Registra quem recebe as mensagens escritas no canal de chat do Discord. */
  aoReceber(cb: (autor: string, texto: string) => void): void;
  parar(): Promise<void>;
}

export class AdaptadorFalso implements AdaptadorDiscord {
  enviadas: { tipo: string; texto: string }[] = [];
  private cb: ((autor: string, texto: string) => void) | undefined;
  conectado = (): boolean => true;
  async enviar(tipo: string, texto: string): Promise<void> {
    this.enviadas.push({ tipo, texto });
  }
  aoReceber(cb: (autor: string, texto: string) => void): void {
    this.cb = cb;
  }
  /** Para os testes: simula alguém escrevendo no Discord. */
  simularMensagem(autor: string, texto: string): void {
    this.cb?.(autor, texto);
  }
  async parar(): Promise<void> {}
}

/** Remove menções em massa e links de convite que alguém poderia mandar do jogo para o Discord. */
export function limparParaDiscord(texto: string): string {
  return texto.replace(/@(everyone|here)/gi, "@​$1").replace(/<@[&!]?\d+>/g, "[menção]").replace(/discord\.gg\/\S+/gi, "[convite removido]").slice(0, 1800);
}

export interface OpcoesDiscord {
  token: string;
  canalChat: string;
  canalEventos: string;
}

/** Adaptador real (discord.js, instalado à parte: npm i discord.js). Carregado só se houver token. */
export async function criarAdaptadorDiscord(o: OpcoesDiscord): Promise<AdaptadorDiscord> {
  const nome = "discord.js";
  const dj = (await import(nome)) as {
    Client: new (opts: unknown) => {
      login(t: string): Promise<string>;
      destroy(): Promise<void>;
      on(ev: string, cb: (...a: never[]) => void): void;
      once(ev: string, cb: (...a: never[]) => void): void;
      isReady(): boolean;
      channels: { fetch(id: string): Promise<{ send?: (t: unknown) => Promise<unknown> } | null> };
    };
    GatewayIntentBits: Record<string, number>;
  };
  const cliente = new dj.Client({ intents: [dj.GatewayIntentBits.Guilds, dj.GatewayIntentBits.GuildMessages, dj.GatewayIntentBits.MessageContent] });
  let cb: ((autor: string, texto: string) => void) | undefined;
  cliente.on("messageCreate", ((m: { author: { bot: boolean; username: string }; member?: { displayName?: string }; channelId: string; content: string }) => {
    if (m.author.bot || m.channelId !== o.canalChat || !m.content) return;
    cb?.(m.member?.displayName ?? m.author.username, m.content);
  }) as never);
  await cliente.login(o.token);
  return {
    conectado: () => cliente.isReady(),
    async enviar(tipo, texto) {
      const canal = await cliente.channels.fetch(tipo === "chat" ? o.canalChat : o.canalEventos);
      await canal?.send?.({ content: limparParaDiscord(texto), allowedMentions: { parse: [] } });
    },
    aoReceber(f) {
      cb = f;
    },
    parar: () => cliente.destroy(),
  };
}
