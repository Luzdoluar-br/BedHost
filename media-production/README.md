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
