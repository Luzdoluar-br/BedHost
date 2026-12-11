import { COR, FONTE } from "./tema";

/** Pãozinho de gato (cat loaf): corpo arredondado, duas orelhas e as patinhas recolhidas. Sem rosto, de propósito. */
export const Loaf: React.FC<{ tamanho?: number }> = ({ tamanho = 220 }) => (
  <svg width={tamanho} height={tamanho * 0.72} viewBox="0 0 220 158" style={{ display: "block" }}>
    <defs>
      <linearGradient id="loaf" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="rgb(92,160,255)" />
        <stop offset="1" stopColor="rgb(36,98,222)" />
      </linearGradient>
    </defs>
    <ellipse cx="110" cy="146" rx="96" ry="7" fill="rgba(0,0,0,0.35)" />
    <path d="M26 112 C16 62 54 30 110 30 C166 30 204 62 194 112 C192 134 178 142 160 142 L60 142 C42 142 28 134 26 112 Z" fill="url(#loaf)" stroke="rgb(210,230,255)" strokeWidth="4" strokeLinejoin="round" />
    <path d="M52 52 L58 12 L88 36 Z" fill="url(#loaf)" stroke="rgb(210,230,255)" strokeWidth="4" strokeLinejoin="round" />
    <path d="M168 52 L162 12 L132 36 Z" fill="url(#loaf)" stroke="rgb(210,230,255)" strokeWidth="4" strokeLinejoin="round" />
    <ellipse cx="78" cy="138" rx="20" ry="9" fill="rgb(120,176,255)" stroke="rgb(210,230,255)" strokeWidth="3" />
    <ellipse cx="124" cy="138" rx="20" ry="9" fill="rgb(120,176,255)" stroke="rgb(210,230,255)" strokeWidth="3" />
    <path d="M176 100 Q186 126 164 136" fill="none" stroke="rgba(210,230,255,0.55)" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

export const Nome: React.FC<{ tamanho?: number }> = ({ tamanho = 110 }) => (
  <div style={{ fontFamily: FONTE, fontWeight: 800, fontSize: tamanho, letterSpacing: tamanho * 0.12, color: COR.branco, lineHeight: 1 }}>BEDLOAF</div>
);

export const ASSINATURA = "Everything in one loaf.";
export const AUTORIA = "Developed by Kope";
