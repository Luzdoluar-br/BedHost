# media-production

Vídeo explicativo do BedHost (animações em Remotion; **ilustrativas**, não são capturas do jogo).

```
cd media-production
npm install
npm run studio     # pré-visualização
npm run amostra    # renderiza out/amostra-10s.mp4 (10 s, 1080p, 30 fps)
```
- `npm run video` renderiza o vídeo completo (`out/bedhost-video.mp4`, ~3:25). Blocos e tempos em `src/roteiro.ts`; cenas em `src/cenas.tsx`; peças em `src/pecas.tsx`. Texto da locução em `docs/roteiro.md`.
- Se existirem `public/musica.ogg` e `public/locucao.mp3`, entram sozinhos no vídeo (música a 25%).
- Paleta em `src/tema.ts` (igual à do BedPanel). Logo em `public/logo.png`.
- Locução: o dono grava. Trilha: o dono fornece um `.ogg` (colocar em `public/`).
- `docs/matriz-de-recursos.md` define o que pode aparecer no vídeo.
- `out/` não vai para o git.

## Clipes gravados no jogo

Os blocos `tipo: "clipe"` tocam gravações reais do Minecraft (`public/clipes/*.mp4`, 1350x688, com o cursor). Foram gravados com o BedHost instalado no mundo "BedHost Teste" (ffmpeg `gdigrab` na janela do jogo). Telas que ainda são reprodução fiel (blocos `navegar`/`duas`) vêm do código real do addon e estão marcadas como "Reprodução fiel" no subtítulo.

- bedpanel-hub / -sistemas / -copia: painel, Sistemas → Loja, Administração → Cópias
- bedchat-config: Integrações → BedChat → Configurar o chat → Formato global
- bedchat-chat: linhas reais de chat com símbolos e placas (`/tellraw @s` com os glifos de `src/telas/chat.json`); o vídeo usa a partir de 19 s
- bedbridge-status: Integrações → BedBridge (neste mundo o BedNet está ausente, e a tela mostra isso)

Roteiros para a locução: `npx tsx scripts/roteiros.ts` gera `docs/roteiro-<id>.md`. Renderizar: `npx remotion render src/index.ts <id> out/<id>.mp4`.
