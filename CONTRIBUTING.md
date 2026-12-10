# Como contribuir

1. Faça um fork e crie uma branch.
2. `npm install`, depois `npm run check`, `npm test` e `npm run build` precisam passar.
3. Lógica nova vai em `products/<produto>/src/nucleo` (pura, sem Minecraft) **com testes** em `tests/`. A camada `jogo/` só liga eventos e formulários.
4. Não invente APIs: confira os tipos em `node_modules/@minecraft/server/index.d.ts`.
5. Não use `§` nem texto digitado por jogador sem passar por `sanitizar`/`paraComando`.
6. Ação que muda algo no mundo: confira a permissão (`exigir`), a hierarquia e registre no `auditar`.
7. Atualize o [CHANGELOG](CHANGELOG.md) e a documentação junto com o código.
8. Não copie código de outros projetos sem licença compatível e crédito em [CREDITOS.md](CREDITOS.md).

Leia também o [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
