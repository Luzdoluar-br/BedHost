# Serviço BedBridge

Servidor Node (fora do jogo) que liga o pack BedBridge ao Discord e a pagamentos.

## Rodar
```
npm install
cp .env.example .env
npm start
```
Variáveis: veja `.env.example`. `BRIDGE_TOKEN` (24+ caracteres) é obrigatório; sem `DISCORD_TOKEN` o serviço roda só com pagamentos.

## Rotas (todas exigem `Authorization: Bearer <BRIDGE_TOKEN>`, exceto o webhook)
- `GET /mc/saude` — estado
- `POST /mc/eventos` — o jogo envia chat/eventos (vai ao Discord)
- `GET /mc/pendentes` — o jogo busca mensagens do Discord e entregas
- `POST /mc/ack` — o jogo confirma o que processou (itens só saem da fila após o ack)
- `POST /webhook/pagamento` — plataforma de pagamento; corpo assinado com HMAC-SHA256 em `X-Assinatura`, com tolerância de tempo (`PAYMENT_TOLERANCE_SECONDS`) e deduplicação por id

## Segurança
- Nunca grave `.env`, tokens ou segredos no git.
- Use HTTPS na frente do serviço.
- Compras duplicadas (mesmo id) são ignoradas; SKU desconhecido é recusado.
