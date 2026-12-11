# Limitações técnicas e divergências encontradas

- **Fluxo BedBridge/BedNet**: o roteiro previa "Minecraft → BedBridge → BedNet → serviço externo". O código confirma, com um detalhe: o BedBridge não acessa a rede; ele pede ao BedNet por eventos de script, e o BedNet chama as rotas do serviço (`/mc/saude`, `/mc/eventos`, `/mc/pendentes`, `/mc/ack`).
- **BedNet** só funciona em servidor dedicado (usa `@minecraft/server-net`). O mundo de teste local não o tem; por isso a tela real do BedBridge mostra "Rede (BedNet): ausente". Não houve gravação do fluxo completo com o serviço rodando; a "Demonstração" do vídeo 05 é simulação.
- **Recursos Beta**: o BedChat e o BedBridge dependem deles. Sem Beta, o chat continua o padrão do jogo.
- **Backup**: o BedPanel só tem "Criar cópia agora" (3 últimas cópias, dentro do mundo). Não encontrei botão de restauração nem backup automático; por isso os vídeos não afirmam nenhum dos dois.
- **Homes** estão no menu do jogador (`/bedhost:menu`), não no painel de administração. O roteiro cita spawn, homes e warps juntos.
- **Comandos conferidos no código**: `/bedhost:painel`, `/bedhost:menu`, `/bedhost:denunciar`, `/bedchat:msg`, `/bedchat:r`, `/bedchat:canais`.
- **Kits** guardam só item e quantidade (encantamentos se perdem); **missões** de minerar podem ser abusadas colocando e quebrando blocos. Não é mostrado nos vídeos, mas consta em `docs/VARREDURA.md`.
- Os add-ons **não foram modificados** para facilitar a produção.
- Marca: os add-ons e o repositório ainda se chamam BedHost/BedPanel; a série usa BEDLOAF como nome do ecossistema, como pedido.
