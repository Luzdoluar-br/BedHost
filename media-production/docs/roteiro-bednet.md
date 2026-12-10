# Roteiro: BedNet 2.0: como funciona e como configurar na BedHosting

Grave a locução em `public/locucao-bednet.mp3`. Cada bloco tem a duração em que a cena fica na tela; ajuste `segundos` em `src/videos/bednet.ts` se a sua fala for maior ou menor.

## 00:00 · intro (12s)

O BedNet é a peça de rede do BedHost: ele faz as chamadas pela internet para o serviço do BedBridge.

## 00:12 · porque (28s)

Os módulos de rede do Minecraft só existem em servidor dedicado. Por isso, só o BedNet os usa. Assim, o BedPanel, o BedChat e o BedBridge carregam em qualquer mundo, e o BedNet só é instalado onde há servidor dedicado.

## 00:40 · instalar (32s)

Envie a pasta BedNet_BP para development_behavior_packs e acrescente o pack ao world_behavior_packs.json, com a versão 2.0.0.

## 01:12 · permissao (38s)

O jogo só libera o módulo de rede se o arquivo config, default, permissions.json permitir. Confira se server-net está em allowed modules. Se não estiver, acrescente, e mantenha os outros módulos que já estão lá.

## 01:50 · config (42s)

Dentro de config, crie uma pasta com o identificador do BedNet. Nela, o arquivo variables.json leva o endereço do seu serviço, e o secrets.json leva a senha, que é a palavra Bearer seguida do mesmo token do serviço. Reinicie o servidor.

## 02:32 · verificar (16s)

No painel, em Integrações, BedBridge, a linha Rede, BedNet mostra se o módulo carregou. Neste mundo de teste o BedNet não está instalado, então aparece ausente, com a explicação em vermelho. Com ele instalado e o serviço no ar, aparece presente e a ponte conectada. Se aparecer recusa do token, confira o secrets.json.

## 02:48 · seguranca (28s)

Cuidados: o token fica só no arquivo secrets.json, nunca no chat ou em repositórios. O BedNet só chama quatro rotas do serviço. Use sempre HTTPS, e se o token vazar, gere outro nos dois lados.

## 03:16 · fecho (10s)

Pronto. Com os quatro módulos instalados, o seu servidor tem painel, chat personalizado e ligação com o Discord.

Duração total: 3 min 26 s
