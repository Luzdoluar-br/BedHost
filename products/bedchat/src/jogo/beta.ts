/**
 * O evento de chat só existe na API Beta (@minecraft/server 2.13.0-beta); o resto do projeto compila contra a estável.
 * Declaramos só o que usamos e acessamos por aqui, para o restante do BedChat continuar tipado.
 */
import { world, type Player } from "@minecraft/server";

export interface ChatSendBeforeEvent {
  cancel: boolean;
  readonly message: string;
  readonly sender: Player;
  targets?: Player[];
}

interface SinalChat {
  subscribe(callback: (e: ChatSendBeforeEvent) => void): (e: ChatSendBeforeEvent) => void;
}

/** Devolve o sinal do chat ou undefined se o mundo não tem os recursos Beta ligados. */
export function sinalDoChat(): SinalChat | undefined {
  const antes = world.beforeEvents as unknown as { chatSend?: SinalChat };
  return antes.chatSend && typeof antes.chatSend.subscribe === "function" ? antes.chatSend : undefined;
}
