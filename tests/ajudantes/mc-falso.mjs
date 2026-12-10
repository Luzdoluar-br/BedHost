// Jogo falso mínimo: só o barramento de script events, o relógio (ticks) e propriedades dinâmicas. O resto é um objeto "curinga" que aceita tudo.
function curinga() {
  const f = function () {};
  return new Proxy(f, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : curinga()),
    apply: () => curinga(),
    construct: () => curinga(),
  });
}
const estado = {
  tick: 0,
  tarefas: [],
  proximoId: 1,
  fila: [],
  entregues: 0,
  porTick: 0,
  porEvento: {},
  assinantes: { scriptEventReceive: [], worldLoad: [], startup: [] },
  props: new Map(),
  limitePorTick: 3000,
  estourou: null,
  carregado: false,
  formularios: [],
  responder: null,
  maiorMensagem: {},
  config: {},
  jogadores: [],
  servidor: null,
  pedidosHttp: [],
  mensagensChat: [],
};
function emitir(nome, ev) {
  for (const fn of estado.assinantes[nome] ?? []) fn(ev);
}
function evento(nome) {
  return { subscribe: (fn) => (estado.assinantes[nome] ??= []).push(fn), unsubscribe: () => {} };
}
const afterEvents = new Proxy({}, { get: (_, k) => evento(String(k)) });
const beforeEvents = new Proxy({}, { get: (_, k) => evento(`antes:${String(k)}`) });
const agendar = (fn, atraso, repete) => {
  const id = estado.proximoId++;
  estado.tarefas.push({ id, fn, quando: estado.tick + Math.max(1, atraso), repete: repete ? Math.max(1, atraso) : 0 });
  return id;
};
const system = {
  afterEvents,
  beforeEvents: new Proxy({}, { get: (_, k) => (k === "startup" ? evento("startup") : evento(`antes:${String(k)}`)) }),
  get currentTick() { return estado.tick; },
  runInterval: (fn, t = 1) => agendar(fn, t, true),
  runTimeout: (fn, t = 1) => agendar(fn, t, false),
  run: (fn) => agendar(fn, 1, false),
  clearRun: (id) => { estado.tarefas = estado.tarefas.filter((x) => x.id !== id); },
  runJob: (gen) => { agendar(() => { for (const _ of gen) { /* consome */ } }, 1, false); return 0; },
  sendScriptEvent: (id, message) => {
    estado.fila.push({ id, message: String(message), sourceType: "Server" });
    estado.porEvento[id] = (estado.porEvento[id] ?? 0) + 1;
    estado.maiorMensagem[id] = Math.max(estado.maiorMensagem[id] ?? 0, String(message).length);
  },
};
/** No jogo real, ler o mundo antes do evento worldLoad ("execução antecipada") lança erro e o pack não carrega. */
function cedo(nome) {
  if (!estado.carregado) throw new Error(`world.${nome} chamado em execução antecipada (antes do worldLoad)`);
}
const mundo = {
  afterEvents,
  beforeEvents,
  getAllPlayers: () => (cedo("getAllPlayers"), estado.jogadores),
  getPlayers: () => (cedo("getPlayers"), estado.jogadores),
  getDynamicProperty: (k) => (cedo("getDynamicProperty"), estado.props.get(k)),
  setDynamicProperty: (k, v) => (cedo("setDynamicProperty"), v === undefined ? estado.props.delete(k) : estado.props.set(k, v)),
  getDynamicPropertyIds: () => (cedo("getDynamicPropertyIds"), [...estado.props.keys()]),
  getDynamicPropertyTotalByteCount: () => 0,
  sendMessage: (m) => estado.mensagensChat.push(String(m)),
  getDimension: () => curinga(),
  scoreboard: curinga(),
  structureManager: curinga(),
  gameRules: curinga(),
};
/** Formulários falsos: gravam o que o addon pede para mostrar e respondem pelo "roteiro" (estado.responder). */
function formulario(tipo) {
  return class {
    constructor() { this.tipo = tipo; this.campos = []; this.botoes = []; }
    title(t) { this.titulo = String(t); return this; }
    body(b) { this.corpo = String(b); return this; }
    button(texto, icone) { this.botoes.push({ texto: String(texto), icone: icone ? String(icone) : undefined }); return this; }
    button1(t) { this.b1 = String(t); return this; }
    button2(t) { this.b2 = String(t); return this; }
    textField(rotulo, dica, o) { this.campos.push({ k: "texto", rotulo: String(rotulo), dica: String(dica ?? ""), padrao: o?.defaultValue }); return this; }
    dropdown(rotulo, itens, o) { this.campos.push({ k: "lista", rotulo: String(rotulo), itens: (itens ?? []).map(String), padrao: o?.defaultValueIndex }); return this; }
    slider(rotulo, min, max, o) { this.campos.push({ k: "slider", rotulo: String(rotulo), min, max, padrao: o?.defaultValue }); return this; }
    toggle(rotulo, o) { this.campos.push({ k: "chave", rotulo: String(rotulo), padrao: o?.defaultValue }); return this; }
    label() { return this; }
    divider() { return this; }
    header() { return this; }
    submitButton() { return this; }
    async show(jogador) {
      estado.formularios.push(this);
      const r = estado.responder ? await estado.responder(this, jogador) : { canceled: true };
      return r ?? { canceled: true };
    }
  };
}
const ScriptEventSource = { Server: "Server", Entity: "Entity", Block: "Block", NPCDialogue: "NPCDialogue" };
const sobras = {
  server: { system, world: new Proxy(mundo, { get: (o, k) => (k in o ? o[k] : curinga()) }), ScriptEventSource },
  net: {
    HttpRequestMethod: { Get: "Get", Post: "Post" },
    HttpRequest: class {
      constructor(uri) { this.uri = uri; this.headers = {}; this.method = "Get"; this.body = ""; }
      setMethod(m) { this.method = m; return this; }
      addHeader(k, v) { this.headers[k] = v; return this; }
      setBody(b) { this.body = b; return this; }
    },
    http: {
      request: async (req) => {
        estado.pedidosHttp.push({ uri: req.uri, method: req.method, body: req.body, auth: req.headers.Authorization });
        if (!estado.servidor) throw new Error("sem rede no jogo falso");
        return estado.servidor(req);
      },
    },
  },
  ui: {
    ActionFormData: formulario("acao"),
    ModalFormData: formulario("modal"),
    MessageFormData: formulario("mensagem"),
    FormCancelationReason: { UserBusy: "UserBusy", UserClosed: "UserClosed" },
  },
  admin: { secrets: { get: (k) => estado.config[k] }, variables: { get: (k) => estado.config[k] } },
};
/** Jogador falso: o que o BedPanel/BedChat costumam ler. Tudo o mais cai no curinga. */
function jogadorFalso(nome, tags = []) {
  const caixa = [];
  const base = {
    id: `id-${nome}`, name: nome, nameTag: nome, isValid: true, typeId: "minecraft:player",
    dimension: { id: "minecraft:overworld" },
    location: { x: 0, y: 64, z: 0 },
    recebidas: caixa,
    sendMessage: (m) => caixa.push(String(m)),
    getTags: () => [...tags], hasTag: (t) => tags.includes(t),
    addTag: (t) => { if (!tags.includes(t)) tags.push(t); return true; },
    removeTag: (t) => { const i = tags.indexOf(t); if (i >= 0) tags.splice(i, 1); return i >= 0; },
    isOp: () => false,
    playerPermissionLevel: 1,
    commandPermissionLevel: 0,
    playSound: () => {},
    getDynamicProperty: () => undefined,
    setDynamicProperty: () => {},
  };
  return new Proxy(base, { get: (o, k) => (k in o ? o[k] : curinga()) });
}
globalThis.__mc = {
  jogadorFalso,
  estado,
  exporta: (grupo, nome) => sobras[grupo]?.[nome] ?? curinga(),
  /** Avança um tick: tarefas vencidas, depois entrega os script events (em ordem) até esvaziar. Trava se passar do limite (laço). */
  avancar() {
    estado.tick++;
    estado.porTick = 0;
    for (const t of [...estado.tarefas]) {
      if (t.quando > estado.tick || !estado.tarefas.includes(t)) continue;
      if (t.repete) t.quando = estado.tick + t.repete;
      else estado.tarefas = estado.tarefas.filter((x) => x !== t);
      t.fn();
    }
    while (estado.fila.length) {
      const ev = estado.fila.shift();
      estado.entregues++;
      if (++estado.porTick > estado.limitePorTick) {
        estado.estourou = `mais de ${estado.limitePorTick} script events no tick ${estado.tick} (último: ${ev.id})`;
        estado.fila.length = 0;
        return false;
      }
      emitir("scriptEventReceive", ev);
    }
    return true;
  },
  iniciar() {
    emitir("startup", { customCommandRegistry: curinga(), itemComponentRegistry: curinga(), blockComponentRegistry: curinga() });
    estado.carregado = true;
    emitir("worldLoad", {});
  },
  enviar: (id, message) => system.sendScriptEvent(id, message),
};
