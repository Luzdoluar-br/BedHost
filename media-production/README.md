# media-production

Vídeo explicativo do BedHost (animações em Remotion; **ilustrativas**, não são capturas do jogo).

```
cd media-production
npm install
npm run studio     # pré-visualização
npm run amostra    # renderiza out/amostra-10s.mp4 (10 s, 1080p, 30 fps)
```
- Paleta em `src/tema.ts` (igual à do BedPanel). Logo em `public/logo.png`.
- Locução: o dono grava. Trilha: o dono fornece um `.ogg` (colocar em `public/`).
- `docs/matriz-de-recursos.md` define o que pode aparecer no vídeo.
- `out/` não vai para o git.
