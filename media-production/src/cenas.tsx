import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COR, FONTE } from "./tema";
import { Centro, ChatAnimado, MenuAnimado, Modulo, Pontos, Seta, Titulo, suave, useEntrada } from "./pecas";

export const Abertura: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f, fps, config: { damping: 14 } });
  const t = interpolate(f, [20, 45], [0, 1], suave);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <Img src={staticFile("logo.png")} style={{ width: 320, transform: `scale(${0.6 + 0.4 * s})`, opacity: s }} />
      <div style={{ fontFamily: FONTE, color: COR.branco, fontSize: 110, fontWeight: 700, marginTop: 20, opacity: t, transform: `translateY(${(1 - t) * 30}px)` }}>BedHost</div>
      <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 40, opacity: t }}>Addons para servidores Minecraft Bedrock</div>
    </AbsoluteFill>
  );
};

export const Painel: React.FC = () => (
  <>
    <Titulo texto="BedPanel" sub="O painel de administração dentro do jogo" />
    <Centro>
      <div style={{ display: "flex", gap: 90, alignItems: "center", marginTop: -30 }}>
        <MenuAnimado titulo="Painel (Dono)" itens={["Visão geral", "Jogadores", "Moderação", "Comunidade", "Sistemas", "Personalização", "Mundo", "Integrações", "Administração"]} largura={620} passo={14} compacto />
        <MenuAnimado titulo="Painel (Ajudante)" itens={["Visão geral", "Jogadores", "Moderação", "Ajuda"]} cinzas={[]} largura={520} inicio={150} passo={30} />
      </div>
    </Centro>
  </>
);

export const Chat: React.FC = () => (
  <>
    <Titulo texto="Ranks e chat" sub="BedChat: símbolo, placa e cor de cada cargo" />
    <Centro>
      <ChatAnimado
        linhas={[
          { placa: "MEMBRO", cor: "#5aa0ff", nome: "Ana", texto: "alguém quer fazer a mina?" },
          { placa: "VIP", cor: "#f5c542", nome: "Bia", texto: "bora! me espera no spawn" },
          { placa: "MOD", cor: "#3ddc97", nome: "Caio", texto: "lembrem: PvP só na arena" },
          { placa: "DONO", cor: "#ff7a45", nome: "Eric", texto: "evento começa em 10 minutos!" },
        ]}
        passo={60}
      />
    </Centro>
    <Rodape texto="Canais: ! global · ~ local · # clã · $ equipe · + VIP — mensagens privadas, filtro e antispam" de={160} />
  </>
);

export const Economia: React.FC = () => (
  <>
    <Titulo texto="Economia" sub="Zaps, kits e loja" />
    <Centro>
      <div style={{ display: "flex", gap: 70 }}>
        <MenuAnimado titulo="Carteira" itens={["Saldo: 1.250 Zaps", "Enviar a um jogador", "Extrato", "Ranking dos mais ricos"]} largura={520} inicio={25} passo={30} />
        <MenuAnimado titulo="Loja" itens={["Kit Iniciante", "Kit Mineiro", "VIP (30 dias)", "Cupom de desconto"]} largura={520} inicio={150} passo={30} />
      </div>
    </Centro>
    <Rodape texto="Recompensa diária com sequência · ranks com validade · taxa configurável nas transferências" de={300} />
  </>
);

export const Clas: React.FC = () => (
  <>
    <Titulo texto="Clãs" sub="Cada grupo com sua tag no chat" />
    <Centro>
      <div style={{ display: "flex", gap: 90, alignItems: "flex-start" }}>
        <div style={{ paddingTop: 20 }}>
          <Pontos itens={["Criar, convidar e pedir entrada", "Papéis: Recruta, Membro, Oficial, Vice-líder, Líder", "Banco do clã com XP e nível", "Aliados e rivais"]} />
        </div>
        <ChatMini />
      </div>
    </Centro>
  </>
);
const ChatMini: React.FC = () => {
  const a = useEntrada(90);
  return (
    <div style={{ opacity: a, fontFamily: "Consolas, monospace", fontSize: 32, color: "#fff", background: "rgba(0,0,0,0.55)", padding: 22, borderRadius: 10, marginTop: 20 }}>
      <span style={{ color: COR.claro }}>[Lobos]</span> <span style={{ background: "#5aa0ff", color: "#071230", padding: "0 8px", borderRadius: 4, fontSize: 26 }}>MEMBRO</span> Ana <span style={{ color: "#777" }}>»</span> vamos pra base!
    </div>
  );
};

export const Comunidade: React.FC = () => (
  <>
    <Titulo texto="Comunidade" sub="Para manter o servidor vivo" />
    <Centro>
      <Pontos itens={["Eventos agendados, com inscrição e premiação em Zaps", "Missões diárias, semanais e conquistas", "Votações com encerramento automático", "Tickets de suporte e sugestões com votos"]} passo={50} />
    </Centro>
  </>
);

export const Modulos: React.FC = () => (
  <>
    <Titulo texto="Os módulos conversam entre si" sub="Sem dependência obrigatória: cada um funciona sozinho" />
    <AbsoluteFill>
      <Modulo nome="BedPanel" sub="painel e ranks" x={120} y={300} de={10} />
      <Modulo nome="BedChat" sub="chat personalizado" x={600} y={300} de={40} />
      <Modulo nome="BedBridge" sub="Discord e pagamentos" x={1080} y={300} de={70} />
      <Modulo nome="BedNet" sub="rede (servidor dedicado)" x={1080} y={600} de={110} tracejado />
      <Modulo nome="Serviço" sub="Discord e pagamentos" x={1500} y={600} de={140} cor={COR.claro} tracejado />
      <Seta x1={450} y1={360} x2={600} y2={360} de={60} />
      <Seta x1={930} y1={360} x2={1080} y2={360} de={90} />
      <Seta x1={1245} y1={440} x2={1245} y2={600} de={125} />
      <Seta x1={1410} y1={660} x2={1500} y2={660} de={155} />
    </AbsoluteFill>
    <Rodape texto="Painel → Chat: ranks e clãs · Chat → Bridge: mensagens · Bridge ⇄ BedNet ⇄ serviço: Discord e compras" de={170} />
  </>
);

export const Limites: React.FC = () => (
  <>
    <Titulo texto="O que você precisa saber" sub="Honestidade antes de instalar" />
    <Centro>
      <Pontos cor={COR.claro} itens={["Discord e pagamentos: servidor dedicado + BedNet + serviço Node rodando", "Kits não guardam encantamentos, nome nem durabilidade", "Silêncio e filtro valem só no chat do BedChat", "BedChat e BedBridge usam recursos Beta do Minecraft"]} passo={50} />
    </Centro>
  </>
);

export const Fecho: React.FC = () => {
  const a = useEntrada(0, 25);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: a }}>
      <Img src={staticFile("logo.png")} style={{ width: 200, marginBottom: 20 }} />
      <div style={{ fontFamily: FONTE, color: COR.branco, fontSize: 84, fontWeight: 700 }}>BedHost</div>
      <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 40, marginTop: 10 }}>Administração e comunidade, num só lugar</div>
    </AbsoluteFill>
  );
};

const Rodape: React.FC<{ texto: string; de: number }> = ({ texto, de }) => {
  const a = useEntrada(de);
  return <div style={{ position: "absolute", bottom: 190, left: 0, right: 0, textAlign: "center", fontFamily: FONTE, fontSize: 30, color: COR.claro, opacity: a }}>{texto}</div>;
};
