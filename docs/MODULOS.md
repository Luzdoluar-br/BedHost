# Módulos opcionais: BedChat e BedBridge

O **BedPanel** funciona sozinho (API estável). Os dois módulos abaixo são packs **separados** que usam APIs **Beta** do Minecraft e conversam com o painel só por script events.

| Pack | Precisa de | Para quê |
|---|---|---|
| BedChat | "Beta APIs" ligado no mundo | Cargo no chat, canais (`!` global, `~` local, `#` clã, `$` equipe, `+` VIP, `?` ajuda, `*` anúncio), filtro, antispam, histórico, mute |
| BedBridge | "Beta APIs" ligado (carrega em qualquer mundo) | Fila, deduplicação e entrega de compras; chat ↔ Discord e eventos. **Não faz rede**: pede ao BedNet |
| BedNet | Beta + **servidor dedicado (BDS)** | Única peça que usa `server-net`/`server-admin`: executa as chamadas HTTP do BedBridge (só rotas `/mc/*`) |

### Como os módulos conversam
Só por script event, sem dependência obrigatória (cada um aceita só origem `Server` e valida o texto):

```
BedPanel ──ranks/clãs──▶ BedChat ──chat_msg──▶ BedBridge ──http_req──▶ BedNet ──HTTP──▶ serviço ──▶ Discord
BedPanel ◀─config/hist/status── BedChat        BedBridge ◀─http_res── BedNet
BedPanel ◀─entrega── BedBridge ──entrega_ok◀── BedPanel      BedBridge ◀─discord_msg── (serviço)
```
Mensagens de rede passam em partes de ~600 caracteres (limite do script event), remontadas na outra ponta. O painel (Integrações) mostra quem está presente.

## Limites (leia antes)
- Nada disso foi testado dentro do Minecraft ainda; só a lógica pura tem teste automático.
- `@minecraft/server-net` só existe em servidor dedicado, por isso só o BedNet o usa. No mundo local (single player/LAN) o BedNet nem carrega: instale só BedPanel + BedChat + BedBridge (o BedBridge fica avisando "sem rede", e a conversa Painel ↔ Chat ↔ Bridge funciona normalmente).
- Glifos de cargo/clã precisam do resource pack do BedPanel instalado.
- Pagamento é externo: a plataforma avisa o serviço (webhook assinado); o serviço entrega no jogo. O addon não processa dinheiro.
- Não há territórios/claims, nem métricas de CPU/RAM (o painel mostra TPS estimado).

## Instalar o BedChat
1. Instale o BedPanel (resource + behavior).
2. Instale `BedChat-2.0.0.mcpack` (ou `node tools/instalar-dev.mjs "<mundo>" --com-chat`).
3. Ligue "Beta APIs" no mundo. Config do chat: BedPanel → Personalização → Chat.

## Instalar o BedBridge (servidor dedicado)
1. Instale os packs `BedBridge-2.0.0.mcpack` e `BedNet-2.0.0.mcpack` no BDS (`--com-ponte --com-rede` no instalador de desenvolvimento).
2. `config/default/permissions.json` do servidor: permita `@minecraft/server-net`.
3. `config/<uuid do BedNet dc1d6fec-a077-4bc7-aa89-364b7ad0157a>/variables.json`: `{ "bridge_url": "https://seu-servico" }`.
4. `config/<uuid do BedNet>/secrets.json`: `{ "bridge_auth": "Bearer <BRIDGE_TOKEN>" }` (a configuração fica no BedNet, não no BedBridge).
5. Suba o serviço (próxima seção). O painel mostra o estado em Integrações.

## Serviço (services/bedbridge)
```
cd services/bedbridge
npm install
cp .env.example .env   # preencha; nunca suba o .env
npm start
```
Detalhes em [services/bedbridge/README.md](../services/bedbridge/README.md).

## Mapeamento de produtos
Cada produto da plataforma de pagamento tem um SKU. Em `PRODUTOS` (no `.env`) ligue o SKU ao **id do produto** criado na loja do BedPanel:
`PRODUTOS={"vip-30d":"vip-30-dias"}`. Compra de SKU desconhecido é recusada e registrada.
