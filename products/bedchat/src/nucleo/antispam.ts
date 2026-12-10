/** Anti-spam e modo lento. O estado fica em memória (some quando o servidor reinicia, o que é o esperado). */
import { normalizar } from "../../../bedpanel/src/nucleo/texto.ts";
import type { ConfigChat } from "./config.ts";

const forma = (t: string): string => normalizar(t).replace(/\s+/g, " ");

interface EstadoJogador {
  /** Horários (ms) das últimas mensagens. */
  tempos: number[];
  ultimaTexto: string;
  ultimaEm: number;
}

export type Veredito = { ok: true; texto: string } | { ok: false; motivo: string };

export class AntiSpam {
  private readonly estados = new Map<string, EstadoJogador>();

  /**
   * Confere a mensagem. `isento` (equipe) pula todas as regras. Devolve o texto (que pode ter sido ajustado: excesso de maiúsculas
   * vira minúscula) ou o motivo de barrar. Só registra a mensagem se ela passar.
   */
  verificar(id: string, texto: string, agora: number, cfg: ConfigChat, isento: boolean): Veredito {
    if (isento) return { ok: true, texto };
    const e = this.estados.get(id) ?? { tempos: [], ultimaTexto: "", ultimaEm: 0 };
    if (cfg.lentoSeg > 0 && e.ultimaEm > 0) {
      const falta = Math.ceil((e.ultimaEm + cfg.lentoSeg * 1000 - agora) / 1000);
      if (falta > 0) return { ok: false, motivo: `Modo lento: espere ${falta} s para falar de novo.` };
    }
    let saida = texto;
    const a = cfg.antispam;
    if (a.ativo) {
      const desde = agora - a.janelaSeg * 1000;
      e.tempos = e.tempos.filter((t) => t > desde);
      if (e.tempos.length >= a.maxMensagens) return { ok: false, motivo: "Calma! Você está enviando mensagens rápido demais." };
      const atual = forma(texto);
      if (a.bloquearRepetidas && atual === e.ultimaTexto && agora - e.ultimaEm < 30_000) return { ok: false, motivo: "Você acabou de enviar essa mesma mensagem." };
      const letras = [...texto].filter((c) => c.toLowerCase() !== c.toUpperCase());
      if (letras.length >= 10) {
        const maiusculas = letras.filter((c) => c === c.toUpperCase()).length;
        if ((maiusculas / letras.length) * 100 > a.maxMaiusculasPct) saida = texto.toLowerCase();
      }
    }
    e.tempos.push(agora);
    e.ultimaTexto = forma(texto);
    e.ultimaEm = agora;
    this.estados.set(id, e);
    return { ok: true, texto: saida };
  }

  esquecer(id: string): void {
    this.estados.delete(id);
  }
}
