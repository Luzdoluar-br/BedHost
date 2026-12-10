# Matriz de recursos (Fase 1) — 10/12/2026

Fonte: código em `products/` + `CHANGELOG.md` + `docs/VARREDURA.md`. **Regra do vídeo: só mostrar o que existe no código; nada que seja "planejado".**

Legenda de validação: **U** = teste automático da lógica (`npm test`, 91 testes) · **J** = confirmado pelo dono dentro do Minecraft · **—** = ainda não visto em jogo. Até 10/12 só o que está marcado **J** foi visto rodando.

| Módulo | Recurso | Existe no código | Validação | Pode entrar no vídeo? |
|---|---|---|---|---|
| BedPanel | Menu principal (Painel, Jogadores, Moderação, Comunidade, Sistemas, Personalização, Mundo, Integrações, Administração, Ajuda), visual azul | sim | J (parcial: Integrações) | sim, como animação ilustrativa |
| BedPanel | Jogadores, moderação (advertir, expulsar, banir com prazo, denúncias), auditoria | sim | U | sim, ilustrativo |
| BedPanel | Ranks (símbolo + placa em glyph, cor, prefixo, validade) e cargo (Ajudante…Dono) | sim | U + J (placa MEMBRO no chat) | sim |
| BedPanel | Zaps (carteira, extrato, envio com taxa, ranking), kits, recompensa diária | sim | U | sim, ilustrativo |
| BedPanel | Loja (kit/rank, cupons, rank com validade) | sim | U | sim, ilustrativo |
| BedPanel | Clãs (papéis, banco com XP, aliados/rivais) | sim | U | sim, ilustrativo |
| BedPanel | Eventos agendados, missões, votações, tickets, sugestões | sim | U | sim, ilustrativo (citar limites de missões) |
| BedPanel | Mundo (hora, clima, spawn, warps, homes, proteção do spawn, desempenho) | sim | U (parte) | sim, ilustrativo |
| BedPanel | Administração (grupos de permissão, backups, BedGuide) | sim | U | sim |
| BedPanel | Jogador de teste (NPC) | sim | — (risco: pode não nascer fora de Education) | **não** até testar |
| BedChat | Formato por variáveis (`{glyph} {tag} {player}`…), canais `! ~ # $ + ? *`, privadas, menções, filtro, antispam, silenciar, histórico | sim | U + J (formato e placa) | sim; canais/filtro ilustrativos |
| BedBridge | Chat/eventos → Discord e Discord → jogo, entrega de pagamentos confirmados | sim | U (cadeia completa com serviço falso) | sim, **ilustrativo**; avisar "servidor dedicado + BedNet" |
| BedNet | Chamadas HTTP do BedBridge (só servidor dedicado) | sim | U (com serviço falso) | só em explicação de requisitos |
| Serviço | `services/bedbridge` (webhook assinado, fila em disco) | sim | U | só em explicação de requisitos |

## Limites a dizer no vídeo (honestidade)
- Kits perdem encantamentos/nome/durabilidade.
- Missões: dá para farmar "minerar"; "jogar" conta AFK.
- Silêncio e filtro valem só para o chat do BedChat (não para `/tell`, `/msg`).
- Discord e pagamentos exigem servidor dedicado, BedNet e o serviço Node rodando.
- Nada de recursos "futuros" (Central de territórios/claims não existe).

## Próximas fases
4. Roteiro e storyboard (um módulo por bloco, ~5–8 min) · 5. Componentes de cena (cartão de menu, linha de chat, diagrama de módulos) · 6. Locução (dono grava) e trilha `.ogg` (dono fornece) · 7. Render final 1080p + legendas · 8. Revisão contra esta matriz **depois** de o dono validar em jogo.
