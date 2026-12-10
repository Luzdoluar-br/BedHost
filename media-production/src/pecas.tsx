import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COR, FONTE } from "./tema";

export const suave = { easing: Easing.out(Easing.cubic), extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Aparece (fade + sobe) começando no frame `de`. */
export const useEntrada = (de: number, dur = 18): number => interpolate(useCurrentFrame(), [de, de + dur], [0, 1], suave);

export const Titulo: React.FC<{ texto: string; sub?: string }> = ({ texto, sub }) => {
  const a = useEntrada(0);
  return (
    <div style={{ position: "absolute", top: 70, left: 0, right: 0, textAlign: "center", opacity: a, transform: `translateY(${(1 - a) * 24}px)` }}>
      <div style={{ fontFamily: FONTE, color: COR.branco, fontSize: 68, fontWeight: 700 }}>{texto}</div>
      {sub && <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 32, marginTop: 6 }}>{sub}</div>}
    </div>
  );
};

export const Caixa: React.FC<{ children: React.ReactNode; largura?: number; de?: number }> = ({ children, largura = 760, de = 0 }) => {
  const a = useEntrada(de);
  return (
    <div style={{ width: largura, background: "rgba(7,18,48,0.92)", border: `3px solid ${COR.eletrico}`, borderRadius: 18, padding: 28, opacity: a, transform: `translateY(${(1 - a) * 40}px)`, boxShadow: "0 0 60px rgba(47,128,255,0.30)" }}>
      {children}
    </div>
  );
};

export const Botao: React.FC<{ texto: string; ativo?: boolean; cinza?: boolean; compacto?: boolean }> = ({ texto, ativo, cinza, compacto }) => (
  <div style={{ fontFamily: FONTE, fontSize: compacto ? 28 : 34, color: cinza ? "rgba(235,245,255,0.35)" : COR.branco, padding: compacto ? "7px 20px" : "12px 22px", marginBottom: compacto ? 7 : 10, borderRadius: 10, background: ativo ? COR.eletrico : "rgba(47,128,255,0.12)", transform: `translateX(${ativo ? 14 : 0}px)` }}>{texto}</div>
);

/** Menu com destaque que desce de item em item a cada `passo` frames. */
export const MenuAnimado: React.FC<{ titulo: string; itens: string[]; cinzas?: string[]; inicio?: number; passo?: number; largura?: number; compacto?: boolean }> = ({ titulo, itens, cinzas = [], inicio = 30, passo = 16, largura, compacto }) => {
  const f = useCurrentFrame();
  const alvo = Math.min(itens.length - 1, Math.floor(Math.max(0, f - inicio) / passo));
  return (
    <Caixa largura={largura}>
      <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 38, fontWeight: 700, marginBottom: 16 }}>{titulo}</div>
      {itens.map((t, i) => <Botao key={t} texto={t} ativo={f >= inicio && i === alvo} cinza={cinzas.includes(t)} compacto={compacto} />)}
    </Caixa>
  );
};

/** Linhas de chat que entram uma a uma. `placa` é o rótulo do cargo em quadrinho colorido. */
export interface LinhaChat { placa: string; cor: string; nome: string; texto: string }
export const ChatAnimado: React.FC<{ linhas: LinhaChat[]; inicio?: number; passo?: number }> = ({ linhas, inicio = 20, passo = 45 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ width: 1100, background: "rgba(0,0,0,0.55)", borderRadius: 10, padding: "18px 24px", fontFamily: "Consolas, 'Courier New', monospace", fontSize: 34, minHeight: 330 }}>
      {linhas.map((l, i) => {
        const a = interpolate(f, [inicio + i * passo, inicio + i * passo + 14], [0, 1], suave);
        return (
          <div key={i} style={{ opacity: a, transform: `translateX(${(1 - a) * -30}px)`, marginBottom: 14, color: "#fff", whiteSpace: "nowrap" }}>
            <span style={{ background: l.cor, color: "#071230", fontWeight: 700, padding: "0 10px", borderRadius: 4, marginRight: 12, fontSize: 28 }}>{l.placa}</span>
            <span style={{ color: l.cor }}>{l.nome}</span>
            <span style={{ color: "#777" }}> » </span>
            {l.texto}
          </div>
        );
      })}
    </div>
  );
};

export const Pontos: React.FC<{ itens: string[]; inicio?: number; passo?: number; cor?: string }> = ({ itens, inicio = 15, passo = 28, cor = COR.eletrico }) => (
  <div>
    {itens.map((t, i) => <Ponto key={t} texto={t} de={inicio + i * passo} cor={cor} />)}
  </div>
);
const Ponto: React.FC<{ texto: string; de: number; cor: string }> = ({ texto, de, cor }) => {
  const a = useEntrada(de, 14);
  return (
    <div style={{ display: "flex", alignItems: "center", fontFamily: FONTE, fontSize: 40, color: COR.branco, marginBottom: 22, opacity: a, transform: `translateX(${(1 - a) * 40}px)` }}>
      <div style={{ width: 16, height: 16, borderRadius: 4, background: cor, marginRight: 22 }} />
      {texto}
    </div>
  );
};

export const Modulo: React.FC<{ nome: string; sub: string; x: number; y: number; de: number; cor?: string; tracejado?: boolean }> = ({ nome, sub, x, y, de, cor = COR.eletrico, tracejado }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f - de, fps, config: { damping: 14 } });
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 330, padding: "20px 16px", textAlign: "center", borderRadius: 16, border: `3px ${tracejado ? "dashed" : "solid"} ${cor}`, background: "rgba(7,18,48,0.92)", transform: `scale(${Math.max(0, s)})`, opacity: Math.min(1, Math.max(0, s)) }}>
      <div style={{ fontFamily: FONTE, fontSize: 40, fontWeight: 700, color: COR.branco }}>{nome}</div>
      <div style={{ fontFamily: FONTE, fontSize: 24, color: COR.claro, marginTop: 6 }}>{sub}</div>
    </div>
  );
};

/** Seta horizontal ou vertical animada entre dois pontos (x1,y1)->(x2,y2). */
export const Seta: React.FC<{ x1: number; y1: number; x2: number; y2: number; de: number; rotulo?: string }> = ({ x1, y1, x2, y2, de, rotulo }) => {
  const a = useEntrada(de, 20);
  const dx = x2 - x1, dy = y2 - y1;
  const comp = Math.hypot(dx, dy) * a;
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    <>
      <div style={{ position: "absolute", left: x1, top: y1 - 3, width: comp, height: 6, background: COR.claro, borderRadius: 3, transformOrigin: "0 50%", transform: `rotate(${ang}deg)` }} />
      {rotulo && <div style={{ position: "absolute", left: (x1 + x2) / 2 - 120, top: (y1 + y2) / 2 - 46, width: 240, textAlign: "center", fontFamily: FONTE, fontSize: 24, color: COR.claro, opacity: a }}>{rotulo}</div>}
    </>
  );
};

export const Centro: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingTop: 70 }}>{children}</AbsoluteFill>
);
