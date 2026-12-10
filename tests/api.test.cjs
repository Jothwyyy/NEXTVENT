const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { once } = require("node:events");
const { test } = require("node:test");
const mongoose = require("mongoose");
const { mongo } = mongoose;
const { crearApp } = require("../src/app.ts");
const { Evento } = require("../src/models/Evento.ts");
const { Sesion } = require("../src/models/Sesion.ts");
const { Usuario } = require("../src/models/Usuario.ts");
const { Config } = require("../src/config/env.ts");

function persistencia(t, Modelo) {
  const docs = new Map();
  const buscar = (filtro) => [...docs.values()].filter((doc) => Object.entries(filtro).every(([campo, valor]) =>
    valor?.$gt instanceof Date ? doc[campo] > valor.$gt
      : valor?.$ne !== undefined ? String(doc[campo]) !== String(valor.$ne) : String(doc[campo]) === String(valor),
  ));
  const hidratar = (doc, conHash = false) => {
    if (!doc) return null;
    if (Modelo !== Usuario || conHash) return Modelo.hydrate(doc);
    const { passwordHash, ...publico } = doc;
    return Modelo.hydrate(publico);
  };
  t.mock.method(Modelo.prototype, "save", async function () {
    await this.validate();
    for (const [campos, opciones] of Modelo.schema.indexes()) {
      if (!opciones.unique) continue;
      const filtro = Object.fromEntries(Object.keys(campos).map((campo) => [campo, this.get(campo)]));
      if (buscar(filtro).some((doc) => !doc._id.equals(this._id))) {
        throw new mongo.MongoServerError({ message: "duplicate key", code: 11000, keyPattern: campos });
      }
    }
    docs.set(String(this._id), this.toObject());
    return this;
  });
  t.mock.method(Modelo, "create", (datos) => new Modelo(datos).save());
  t.mock.method(Modelo, "findOne", (filtro) => {
    const [doc] = buscar(filtro);
    return {
      select: (proyeccion) => Promise.resolve(hidratar(doc, proyeccion === "+passwordHash")),
      then: (resolve, reject) => Promise.resolve(hidratar(doc)).then(resolve, reject),
    };
  });
  t.mock.method(Modelo, "findById", async (id) => hidratar(docs.get(String(id))));
  t.mock.method(Modelo, "find", (filtro) => ({
    sort: () => ({ skip: (salto) => ({ limit: (limite) => ({
      exec: async () => buscar(filtro)
        .sort((a, b) => a.fechaInicio - b.fechaInicio || String(a._id).localeCompare(String(b._id)))
        .slice(salto, salto + limite).map((doc) => hidratar(doc)),
    }) }) }),
  }));
  t.mock.method(Modelo, "deleteOne", async (filtro) => {
    const [doc] = buscar(filtro);
    return { deletedCount: doc && docs.delete(String(doc._id)) ? 1 : 0 };
  });
  return docs;
}

async function iniciar(t) {
  const usuarios = persistencia(t, Usuario);
  const sesiones = persistencia(t, Sesion);
  persistencia(t, Evento);
  const origen = "https://nextvent.example";
  const server = crearApp({ origenWeb: origen, cookieSegura: true, claveQr: Buffer.alloc(32, 1) }).listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const peticion = async (method, ruta, datos, headers = {}) => {
    const res = await fetch(`${base}${ruta}`, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      ...(datos === undefined ? {} : { body: JSON.stringify(datos) }),
    });
    const texto = await res.text();
    const setCookie = res.headers.get("set-cookie");
    return { status: res.status, body: texto ? JSON.parse(texto) : null, setCookie, cookie: setCookie?.split(";")[0], cache: res.headers.get("cache-control") };
  };
  return { usuarios, sesiones, origen, peticion };
}

const password = "clave de demostración";

test("usa el dominio Vercel de cada entorno cuando no se define WEB_ORIGIN", () => {
  const base = {
    NODE_ENV: "production", PORT: "3000", MONGODB_URI: "mongodb://localhost",
    QR_SECRET: "ab".repeat(32), SMTP_HOST: "smtp.example.com", SMTP_PORT: "587",
    SMTP_USER: "pruebas", SMTP_PASSWORD: "secret", MAIL_FROM: "no-reply@example.com",
  };
  assert.equal(new Config({ ...base, VERCEL: "1", VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "nextvent.vercel.app" }).WEB_ORIGIN, "https://nextvent.vercel.app");
  assert.equal(new Config({ ...base, VERCEL: "1", VERCEL_ENV: "preview", VERCEL_URL: "nextvent-git-feature.vercel.app" }).WEB_ORIGIN, "https://nextvent-git-feature.vercel.app");
  assert.throws(() => new Config({ ...base, WEB_ORIGIN: "http://inseguro.example" }), /HTTPS en producción/);
});

test("registra participantes por defecto, rechaza roles inválidos y autentica con sesiones revocables", async (t) => {
  const { usuarios, sesiones, peticion } = await iniciar(t);
  const email = "ana@example.com";
  const registro = { email: " ANA@example.com ", nombre: "Ana García", password };
  for (const rol of ["administrador", null, ["organizador"]]) {
    assert.equal((await peticion("POST", "/auth/registro", { ...registro, rol })).status, 400);
  }
  assert.equal((await peticion("GET", "/me")).status, 401);

  const creada = await peticion("POST", "/auth/registro", registro);
  assert.equal(creada.status, 201);
  const { _id } = creada.body;
  assert.deepEqual(creada.body, { _id, email, nombre: "Ana García", rol: "participante" });
  assert.match(usuarios.get(_id).passwordHash, /^scrypt-v1\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  assert.equal((await peticion("POST", "/auth/registro", { ...registro, email })).status, 409);

  const claveIncorrecta = await peticion("POST", "/auth/login", { email, password: "incorrecta" });
  const cuentaInexistente = await peticion("POST", "/auth/login", { email: "otra@example.com", password });
  assert.equal(claveIncorrecta.status, 401);
  assert.equal(claveIncorrecta.setCookie, null);
  assert.deepEqual(cuentaInexistente, claveIncorrecta);

  const login = await peticion("POST", "/auth/login", { email, password });
  assert.equal(login.status, 200);
  assert.deepEqual(login.body, creada.body);
  assert.match(login.setCookie, /HttpOnly/);
  assert.match(login.setCookie, /SameSite=Lax/);
  assert.match(login.setCookie, /Secure/);
  assert.match(login.setCookie, /Path=\/api/);
  const token = login.cookie.slice("nextvent_sesion=".length);
  const [sesion] = sesiones.values();
  assert.equal(sesion.huella, createHash("sha256").update(token).digest("hex"));
  assert.ok(!JSON.stringify(sesion).includes(token));
  assert.deepEqual((await peticion("GET", "/me", undefined, { Cookie: login.cookie })).body, creada.body);

  const repetido = await peticion("POST", "/auth/login", { email, password }, { Cookie: login.cookie });
  assert.notEqual(repetido.cookie, login.cookie);
  assert.equal((await peticion("GET", "/me", undefined, { Cookie: login.cookie })).status, 401);
  const [vigente] = sesiones.values();
  vigente.expiraEn = new Date(Date.now() - 1000);
  assert.equal((await peticion("GET", "/me", undefined, { Cookie: repetido.cookie })).status, 401);

  const otroLogin = await peticion("POST", "/auth/login", { email, password }, { Cookie: repetido.cookie });
  assert.equal((await peticion("POST", "/auth/logout", undefined, { Cookie: otroLogin.cookie, Origin: "https://otra.example" })).status, 403);
  assert.equal(sesiones.size, 1);
  assert.equal((await peticion("POST", "/auth/logout", undefined, { Cookie: otroLogin.cookie })).status, 204);
  assert.equal(sesiones.size, 0);
  assert.equal((await peticion("GET", "/me", undefined, { Cookie: otroLogin.cookie })).status, 401);
});

test("las sesiones móviles son revocables y no se intercambian con las cookies web", async (t) => {
  const { sesiones, peticion } = await iniciar(t);
  const email = "organizador@example.com";
  const registro = await peticion("POST", "/auth/registro", { email, password, nombre: "Organizador", rol: "organizador" });
  assert.equal(registro.status, 201);
  const web = await peticion("POST", "/auth/login", { email, password });
  const invalido = await peticion("POST", "/auth/movil/login", { email, password: "incorrecta" });
  assert.equal(invalido.status, 401);
  const movil = await peticion("POST", "/auth/movil/login", { email, password }, { Cookie: web.cookie });
  assert.equal(movil.status, 200);
  assert.equal(movil.setCookie, null);
  assert.equal(movil.cache, "no-store");
  assert.deepEqual(movil.body.cuenta, registro.body);
  const { token } = movil.body;
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  const sesion = [...sesiones.values()].find((s) => s.huella === createHash("sha256").update(token).digest("hex"));
  assert.ok(sesion);
  assert.ok(!JSON.stringify(sesion).includes(token));
  const bearer = { Authorization: `Bearer ${token}` };
  assert.deepEqual((await peticion("GET", "/me", undefined, bearer)).body, registro.body);
  assert.equal((await peticion("GET", "/organizador/eventos", undefined, bearer)).status, 200);
  assert.equal((await peticion("GET", "/me", undefined, { ...bearer, Cookie: web.cookie })).status, 401);
  assert.equal((await peticion("GET", "/me", undefined, { Cookie: `nextvent_sesion=${token}` })).status, 401);
  assert.equal((await peticion("GET", "/me", undefined, { Authorization: `Bearer ${web.cookie.split("=")[1]}` })).status, 401);
  assert.equal((await peticion("POST", "/auth/movil/logout", undefined, { ...bearer, Origin: "https://otro.example" })).status, 403);
  const expiraEn = sesion.expiraEn;
  sesion.expiraEn = new Date(Date.now() - 1000);
  assert.equal((await peticion("GET", "/me", undefined, bearer)).status, 401);
  sesion.expiraEn = expiraEn;
  assert.equal((await peticion("POST", "/auth/movil/logout", undefined, bearer)).status, 204);
  assert.equal((await peticion("POST", "/auth/movil/logout", undefined, bearer)).status, 204);
  assert.equal((await peticion("GET", "/me", undefined, bearer)).status, 401);
  assert.equal((await peticion("GET", "/me", undefined, { Cookie: web.cookie })).status, 200);
});

test("los organizadores solo gestionan sus eventos y el catálogo oculta borradores", async (t) => {
  t.mock.method(mongoose.connection, "transaction", async (operacion) => operacion(undefined));
  const { origen, peticion } = await iniciar(t);
  async function cuenta(nombre, rol) {
    const email = `${nombre}@example.com`;
    const registro = await peticion("POST", "/auth/registro", { nombre, email, password, rol });
    assert.equal(registro.status, 201);
    assert.equal(registro.body.rol, rol);
    const login = await peticion("POST", "/auth/login", { email, password });
    assert.equal(login.status, 200);
    assert.equal(login.body.rol, rol);
    const headers = { Cookie: login.cookie, Origin: origen };
    assert.equal((await peticion("GET", "/me", undefined, headers)).body.rol, rol);
    return { id: registro.body._id, headers };
  }

  const ana = await cuenta("ana", "organizador");
  const luis = await cuenta("luis", "organizador");
  const participante = await cuenta("lina", "participante");
  const dia = 24 * 60 * 60 * 1000;
  const datos = {
    titulo: "Taller de TypeScript", descripcion: "Taller introductorio", capacidad: 20,
    fechaInicio: new Date(Date.now() + dia).toISOString(), fechaFin: new Date(Date.now() + 2 * dia).toISOString(),
    ubicacion: { direccion: "Av. Universidad 100", ciudad: "Tulancingo" },
  };
  assert.equal((await peticion("POST", "/eventos", datos)).status, 401);
  assert.equal((await peticion("POST", "/eventos", datos, participante.headers)).status, 403);
  assert.equal((await peticion("POST", "/eventos", datos, { ...ana.headers, Origin: "null" })).status, 403);
  assert.equal((await peticion("POST", "/eventos", { ...datos, organizador: luis.id }, ana.headers)).status, 400);
  assert.equal((await peticion("POST", "/eventos", { ...datos, estado: "publicado" }, ana.headers)).status, 400);
  assert.equal((await peticion("POST", "/eventos", { ...datos, capacidad: 1.5 }, ana.headers)).status, 400);
  assert.equal((await peticion("POST", "/eventos", { ...datos, fechaFin: datos.fechaInicio }, ana.headers)).status, 400);

  const creado = await peticion("POST", "/eventos", datos, ana.headers);
  assert.equal(creado.status, 201);
  assert.equal(creado.body.organizador, ana.id);
  assert.equal(creado.body.estado, "borrador");
  const id = creado.body._id;
  assert.deepEqual((await peticion("GET", "/eventos")).body, []);
  assert.equal((await peticion("GET", `/eventos/${id}`)).status, 404);
  assert.equal((await peticion("GET", `/organizador/eventos/${id}`, undefined, ana.headers)).status, 200);
  assert.equal((await peticion("GET", `/organizador/eventos/${id}`, undefined, luis.headers)).status, 404);
  assert.deepEqual((await peticion("GET", "/organizador/eventos", undefined, luis.headers)).body, []);
  assert.equal((await peticion("PATCH", `/eventos/${id}`, { titulo: "Evento ajeno" }, luis.headers)).status, 404);
  assert.equal((await peticion("POST", `/eventos/${id}/publicar`, undefined, luis.headers)).status, 404);
  assert.equal((await peticion("PATCH", `/eventos/${id}`, { fechaFin: datos.fechaInicio }, ana.headers)).status, 400);
  assert.equal((await peticion("PATCH", `/eventos/${id}`, { titulo: "Taller actualizado" }, ana.headers)).status, 200);

  const publicado = await peticion("POST", `/eventos/${id}/publicar`, undefined, ana.headers);
  assert.equal(publicado.status, 200);
  assert.equal(publicado.body.estado, "publicado");
  const detalle = await peticion("GET", `/eventos/${id}`);
  assert.equal(detalle.status, 200);
  assert.equal(detalle.body.titulo, "Taller actualizado");
  assert.ok(!("organizador" in detalle.body));
  assert.deepEqual((await peticion("GET", "/eventos?limite=1")).body, [detalle.body]);
  assert.deepEqual((await peticion("GET", "/eventos?limite=1&pagina=2")).body, []);
  for (const [method, ruta] of [["GET", "/usuarios"], ["POST", "/inscripciones"], ["POST", "/asistencias"],
    ["DELETE", `/eventos/${id}`], ["PUT", `/eventos/${id}`]]) {
    assert.equal((await peticion(method, ruta, undefined, ana.headers)).status, 404, `${method} ${ruta}`);
  }
});
