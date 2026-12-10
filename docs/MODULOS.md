# Módulos opcionais: BedChat e BedBridge

O **BedPanel** funciona sozinho (API estável). Os dois módulos abaixo são packs **separados** que usam APIs **Beta** do Minecraft e conversam com o painel só por script events.

| Pack | Precisa de | Para quê |
|---|---|---|
| BedChat | "Beta APIs" ligado no mundo | Cargo no chat, canais (`!` global, `~` local, `#` clã, `$` equipe, `+` VIP, `?` ajuda, `*` anúncio), filtro, antispam, histórico, mute |
| BedBridge | Beta + **servidor dedicado (BDS)** | Chat ↔ Discord, eventos no Discord, entrega de compras confirmadas |

## Limites (leia antes)
- Nada disso foi testado dentro do Minecraft ainda; só a lógica pura tem teste automático.
- `@minecraft/server-net` só funciona em servidor dedicado. No mundo local (single player/LAN) o BedBridge não envia nada.
- Glifos de cargo/clã precisam do resource pack do BedPanel instalado.
- Pagamento é externo: a plataforma avisa o serviço (webhook assinado); o serviço entrega no jogo. O addon não processa dinheiro.
- Não há territórios/claims, nem métricas de CPU/RAM (o painel mostra TPS estimado).

## Instalar o BedChat
1. Instale o BedPanel (resource + behavior).
2. Instale `BedChat-2.0.0.mcpack` (ou `node tools/instalar-dev.mjs "<mundo>" --com-chat`).
3. Ligue "Beta APIs" no mundo. Config do chat: BedPanel → Personalização → Chat.

## Instalar o BedBridge (servidor dedicado)
1. Instale o pack `BedBridge-2.0.0.mcpack` no BDS (`--com-ponte` no instalador de desenvolvimento).
2. `config/default/permissions.json` do servidor: permita `@minecraft/server-net`.
3. `config/default/variables.json` do pack: `{ "bridge_url": "https://seu-servico" }`.
4. `config/default/secrets.json` do pack: `{ "bridge_auth": "Bearer <BRIDGE_TOKEN>" }`.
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
