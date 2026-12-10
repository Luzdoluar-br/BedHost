# Central de Administração BedHosting — escopo e fases

Decisão (10/12): em vez de vários addons soltos, **um único addon BedHosting** com todos os sistemas integrados num painel central.
O BedPanel 1.0 é a base (núcleo, cargos, permissões, auditoria, moderação, mundo). O resto entra como **módulos internos**, por fases.

Regras que valem para tudo: nada de menu fictício, nenhum botão sem função, nenhuma simulação apresentada como recurso real, e
nenhum controle que a Script API não consiga executar de forma confiável.

## Moeda: Zap

- Nome oficial: **Zap** (singular) e **Zaps** (plural). Identificador interno: `zap`.
- Aparece assim em painel, economia, chat, loja, recompensas, transações e clãs. Um só lugar no código define o nome (nada de texto solto).

## Classificação

- **Nativo**: roda direto no addon (Script API estável).
- **Condicional**: depende de API Beta, versão ou permissão do servidor.
- **Externo**: precisa de serviço, bot ou infraestrutura fora do jogo.

| Sistema | Classe | Observação |
| --- | --- | --- |
| Dashboard (online, versão, alertas, atividade) | Nativo | Sem métricas de hardware: o jogo não fornece |
| Jogadores (lista, ficha, tp, kick, ban, advertir, observação) | Nativo | Já existe parte no BedPanel 1.0 |
| Moderação (histórico, banimento temporário, denúncias) | Nativo | Silenciar/mute depende do evento de chat |
| Auditoria / logs (filtros, exportar) | Nativo | Exportar: só texto copiável no jogo; arquivo exige serviço externo |
| Permissões granulares e grupos | Nativo | Base pronta (cargos + sobrescritas); falta grupos personalizados |
| BedRanks (criar, ordenar, cor, prefixo) | Nativo | Cargos próprios, sem depender de plugin de terceiros |
| Glyphs de rank | Condicional | Exige o resource pack com a fonte de glyph; não é emoji no texto |
| BedChat (templates, canais, filtros, anti-spam, mute) | Condicional | Evento de chat só em API **Beta** (`@minecraft/server` beta + experimento "APIs Beta") |
| BedBridge (Discord) | Externo + Condicional | `@minecraft/server-net` (só servidor dedicado, beta) + serviço da ponte; token só no serviço, nunca no addon |
| Clãs | Nativo | Alianças e territórios dependem de proteção de área (ver Gameplay) |
| Economia (Zap, transferências, histórico) | Nativo | Transações com diário de operações para não duplicar dinheiro em falha |
| Kits, recompensas diárias | Nativo | |
| Gameplay e mundo (spawn, homes, warps, hora, clima, PvP) | Nativo | |
| Proteção de áreas (interação, explosões) | Condicional | Eventos "before" de bloco/explosão: conferir o que a versão libera |
| Eventos, missões, conquistas, votações | Nativo | Missões que dependem de evento específico entram só se o evento existir |
| Loja e VIP | Nativo + Externo | Pagamento real só por plataforma externa; o jogo nunca presume pagamento pelo comando do jogador |
| Tickets, sugestões, denúncias | Nativo | Integração Discord via BedBridge |
| BedOptimizer | Nativo (limitado) | Só o que a API mede (jogadores, entidades por contagem, tempo de tick); nunca remove entidade sozinho |
| Backup e restauração | Nativo (limitado) | Das configurações/dados do addon, com validação; não do mundo |
| Atualizações / BedGuide | Nativo | |

## Menu principal (10 vagas = o hub)

Visão geral · Comunidade · Administração · Personalização · Sistemas · Mundo · Integrações · Desempenho · Configurações · Ajuda.
Cada categoria abre um hub ou lista só com o que o cargo pode usar. Primeira tela nunca mostra as 22 áreas.

## Fases

1. **Núcleo reforçado (feito):** jogadores, moderação, mundo, administração; grupos de permissão personalizados; denúncias; histórico de sessões; dashboard.
2. **BedRanks (1.2.0) + Zap/economia (2.0.0), feitos:** cargos próprios, ordem, cor, prefixo e etiquetas de texto curtas; saldo, transferência, histórico.
3. **BedChat + BedBridge (2.0.0, feitos; falta testar no jogo):** reaproveitar o que a VULPUS já tem funcionando (`addon/vulpus_chat_bp`, `addon/vulpus_ponte_bp`).
4. **Clãs, kits, recompensas, loja (2.0.0, feitos):** em cima da economia.
5. **Eventos, missões, votações, tickets, otimizador, backup (2.0.0, feitos).** Ainda não existem: territórios de jogadores e métricas de CPU/memória da hospedagem (a API não oferece).

Antes de cada fase: conferir com a BedHost quais APIs a hospedagem permite (Beta, `server-net`, `server-admin`).

## Referências que já funcionam (VULPUS)

- Visual/JSON UI: `addon/vulpus_rp/ui/vulpus/vulpus_menu.json` (hub, slots, foco).
- Chat: `addon/vulpus_chat_bp` (manifesto com `@minecraft/server` `2.13.0-beta`, evento `chatSend`).
- Ponte: `addon/vulpus_ponte_bp` (`@minecraft/server-net` e `server-admin`, permissões em `config/default/permissions.json`).
