const assert = require("node:assert/strict");
const { createHash, randomBytes, randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { test } = require("node:test");
const mongoose = require("mongoose");
const jsQR = require("jsqr");
const { PNG } = require("pngjs");
const { crearApp } = require("../src/app.ts");
const { Asistencia } = require("../src/models/Asistencia.ts");
const { Evento } = require("../src/models/Evento.ts");
const { Inscripcion } = require("../src/models/Inscripcion.ts");
const { Invitacion } = require("../src/models/Invitacion.ts");
const { Notificacion } = require("../src/models/Notificacion.ts");
const { RecuperacionContrasena } = require("../src/models/RecuperacionContrasena.ts");
const { Sesion } = require("../src/models/Sesion.ts");
const { Usuario } = require("../src/models/Usuario.ts");
const { reservarCupo } = require("../src/services/inscripcion.service.ts");
const { crearServicioPases } = require("../src/services/pase.service.ts");
const { config } = require("../src/config/env.ts");
const nodemailer = require("nodemailer");

const uri = process.env.MONGODB_TEST_URI;

test("inscripciones y asistencia en un MongoDB con transacciones", { skip: !uri && "Define MONGODB_TEST_URI para habilitar la réplica de pruebas" }, async (t) => {
  const dbName = `nextvent_test_${randomUUID().replaceAll("-", "")}`;
  let server;
  t.after(async () => {
    if (server?.listening) await new Promise((resolve) => server.close(resolve));
    try {
      if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
  await Promise.all([Evento.init(), Inscripcion.init(), Sesion.init(), Usuario.init(), Asistencia.init(), Invitacion.init(), Notificacion.init(), RecuperacionContrasena.init()]);
  const claveQr = randomBytes(32);
  const smtpAnterior = config.SMTP;
  config.SMTP = { host: "smtp.example.com", port: 587, secure: false, user: "prueba", password: "secreto", from: "NEXTVENT <no-reply@example.com>" };
  const correos = [];
  t.mock.method(nodemailer, "createTransport", () => ({ sendMail: async (correo) => correos.push(correo), close() {} }));
  t.after(() => { config.SMTP = smtpAnterior; });
  server = crearApp({ origenWeb: "http://localhost", cookieSegura: false, claveQr }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api`;

  async function pedir(method, ruta, sesion, body) {
    const auth = sesion ? sesion.startsWith("Bearer ") ? { Authorization: sesion } : { Cookie: sesion } : {};
    const res = await fetch(`${base}${ruta}`, {
      method,
      headers: { ...auth, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, data: res.status === 204 ? null : await res.json(), cookie: res.headers.get("set-cookie")?.split(";")[0], cache: res.headers.get("cache-control") };
  }

  async function cuenta(nombre, rol, movil = false) {
    const email = `${nombre}@example.com`;
    const password = "clave de demostración";
    const registro = await pedir("POST", "/auth/registro", undefined, { nombre, email, password, rol });
    assert.equal(registro.status, 201);
    assert.equal(registro.data.rol, rol ?? "participante");
    const login = await pedir("POST", movil ? "/auth/movil/login" : "/auth/login", undefined, { email, password });
    assert.equal(login.status, 200);
    if (movil) {
      assert.equal(login.data.cuenta.rol, registro.data.rol);
      assert.match(login.data.token, /^[A-Za-z0-9_-]{43}$/);
      assert.equal(login.cookie, undefined);
      return `Bearer ${login.data.token}`;
    }
    assert.equal(login.data.rol, registro.data.rol);
    assert.ok(login.cookie);
    return login.cookie;
  }

  const organizador = await cuenta("organizador", "organizador", true);
  const organizadorAjeno = await cuenta("otro-organizador", "organizador");
  const ana = await cuenta("ana", undefined, true);
  const luis = await cuenta("luis");
  const dia = 86400000;
  async function nuevoEvento(capacidad, publicar = true, visibilidad = "publico") {
    const ahora = Date.now();
    const evento = await pedir("POST", "/eventos", organizador, {
      capacidad, visibilidad, titulo: "Taller de prueba", descripcion: "Prueba de inscripciones",
      fechaInicio: new Date(ahora + dia).toISOString(), fechaFin: new Date(ahora + 2 * dia).toISOString(),
      ubicacion: { direccion: "Av. Universidad", ciudad: "Tulancingo" },
    });
    assert.equal(evento.status, 201);
    const id = evento.data._id;
    if (publicar) assert.equal((await pedir("POST", `/eventos/${id}/publicar`, organizador)).status, 200);
    return id;
  }
  const reservar = (id, cookie, body) => pedir("POST", `/eventos/${id}/inscripciones`, cookie, body);
  const cancelar = (id, cookie) => pedir("POST", `/inscripciones/${id}/cancelar`, cookie);
  const pase = (id, cookie) => pedir("GET", `/inscripciones/${id}/qr`, cookie);
  const escanear = (id, cookie, codigo) => pedir("POST", `/eventos/${id}/asistencias/validar`, cookie, { codigo });
  const manual = (id, cookie, inscripcionId) => pedir("POST", `/eventos/${id}/asistencias/manual`, cookie, { inscripcionId });
  const inscritos = (id, cookie) => pedir("GET", `/eventos/${id}/inscripciones`, cookie);
  function leerQr(imagen) {
    const prefijo = "data:image/png;base64,";
    assert.ok(imagen.startsWith(prefijo));
    const png = PNG.sync.read(Buffer.from(imagen.slice(prefijo.length), "base64"));
    const qr = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    assert.ok(qr, "La imagen debe contener un QR legible");
    return qr.data;
  }

  await t.test("solo uno obtiene el último cupo; cancelar lo libera una vez y reactivar conserva la inscripción", async () => {
    const evento = await nuevoEvento(1);
    assert.equal((await reservar(evento)).status, 401);
    assert.equal((await reservar(evento, organizador)).status, 403);
    assert.equal((await reservar(evento, ana, { estado: "confirmada" })).status, 400);
    const cookies = [ana, luis];
    const respuestas = await Promise.all(cookies.map((cookie) => reservar(evento, cookie)));
    assert.deepEqual(respuestas.map(({ status }) => status).sort(), [201, 409]);
    const indice = respuestas.findIndex(({ status }) => status === 201);
    const ganador = cookies[indice];
    const otro = cookies[1 - indice];
    const id = respuestas[indice].data._id;
    assert.equal(await Inscripcion.countDocuments({ evento }), 1);
    assert.equal((await pedir("GET", `/eventos/${evento}`)).data.cuposDisponibles, 0);
    assert.equal((await reservar(evento, ganador)).status, 409);
    assert.equal((await cancelar(id, otro)).status, 404);
    assert.deepEqual((await pedir("GET", "/me/inscripciones", otro)).data, []);
    const lista = await pedir("GET", "/me/inscripciones", ganador);
    assert.equal(lista.data[0].estado, "confirmada");
    assert.equal(lista.data[0].evento._id, evento);

    const cancelaciones = await Promise.all([cancelar(id, ganador), cancelar(id, ganador)]);
    assert.ok(cancelaciones.every(({ status, data }) => status === 200 && data.estado === "cancelada" && data.canceladaEn));
    assert.equal((await pedir("GET", `/eventos/${evento}`)).data.cuposDisponibles, 1);
    assert.equal((await reservar(evento, otro)).status, 201);
    assert.equal((await reservar(evento, ganador)).status, 409);
    const propioDelOtro = await Inscripcion.findOne({ evento, estado: "confirmada" });
    assert.equal((await cancelar(propioDelOtro.id, otro)).status, 200);
    const reactivada = await reservar(evento, ganador);
    assert.equal(reactivada.status, 200);
    assert.equal(reactivada.data._id, id);
    assert.equal(await Inscripcion.countDocuments({ evento }), 2);
    assert.equal(await Inscripcion.countDocuments({ evento, estado: "confirmada" }), 1);
    assert.equal((await Inscripcion.findById(id)).canceladaEn, undefined);
  });

  await t.test("rechaza borradores, operaciones después del inicio y reducciones de capacidad por debajo de lo reservado", async () => {
    assert.equal((await reservar(await nuevoEvento(1, false), ana)).status, 404);
    const evento = await nuevoEvento(2);
    const copiaAnterior = await Evento.findById(evento);
    const inscripcion = await reservar(evento, ana);
    assert.equal(inscripcion.status, 201);
    assert.equal((await reservar(evento, luis)).status, 201);
    copiaAnterior.capacidad = 1;
    await assert.rejects(copiaAnterior.save(), mongoose.Error.VersionError);
    assert.equal((await pedir("PATCH", `/eventos/${evento}`, organizador, { capacidad: 1 })).status, 409);
    await Evento.updateOne({ _id: evento }, { $set: { fechaInicio: new Date(Date.now() - 1000) } });
    assert.equal((await cancelar(inscripcion.data._id, ana)).status, 409);
    assert.equal((await Evento.findById(evento)).cuposOcupados, 2);
    const iniciadoConCupo = await nuevoEvento(1);
    await Evento.updateOne({ _id: iniciadoConCupo }, { $set: { fechaInicio: new Date(Date.now() - 1000) } });
    assert.equal((await reservar(iniciadoConCupo, ana)).status, 409);
    assert.equal((await pedir("GET", `/eventos/${iniciadoConCupo}`)).data.inscripcionesAbiertas, false);
  });

  await t.test("emite un QR opaco que solo el dueño puede consultar y lo rota al reactivar", async () => {
    const evento = await nuevoEvento(2);
    const { data: { _id: id } } = await reservar(evento, ana);
    assert.equal((await pase(id)).status, 401);
    assert.equal((await pase(id, luis)).status, 404);
    const qr = await pase(id, ana);
    assert.equal(qr.status, 200);
    assert.equal(qr.cache, "no-store");
    assert.deepEqual(Object.keys(qr.data), ["imagen"]);
    const codigo = leerQr(qr.data.imagen);
    assert.match(codigo, /^[A-Za-z0-9_-]{43}$/);
    const guardada = await Inscripcion.findById(id).select("+qrHuella +qrCifrado").lean();
    assert.equal(guardada.qrHuella, createHash("sha256").update(codigo).digest("hex"));
    assert.ok(!JSON.stringify(guardada).includes(codigo));
    assert.equal(leerQr((await pase(id, ana)).data.imagen), codigo);

    assert.equal((await cancelar(id, ana)).status, 200);
    assert.equal((await pase(id, ana)).data.codigo, "INSCRIPCION_CANCELADA");
    assert.equal((await escanear(evento, organizador, codigo)).data.codigo, "INSCRIPCION_CANCELADA");
    assert.equal((await reservar(evento, ana)).data._id, id);
    assert.notEqual(leerQr((await pase(id, ana)).data.imagen), codigo);
    assert.equal((await escanear(evento, organizador, codigo)).data.codigo, "QR_INVALIDO");

    // Una inscripción del MVP previa al módulo QR recibe un único pase en la primera consulta.
    await Inscripcion.updateOne({ _id: id }, { $unset: { qrHuella: 1, qrCifrado: 1 } });
    const lecturas = await Promise.all([pase(id, ana), pase(id, ana)]);
    assert.ok(lecturas.every(({ status }) => status === 200));
    assert.equal(leerQr(lecturas[0].data.imagen), leerQr(lecturas[1].data.imagen));
  });

  await t.test("valida el QR solo durante el evento y registra exactamente una asistencia por escaneo simultáneo", async () => {
    const evento = await nuevoEvento(2);
    const distinto = await nuevoEvento(1);
    const { data: { _id: id } } = await reservar(evento, ana);
    const { data: { _id: idLuis } } = await reservar(evento, luis);
    const codigo = leerQr((await pase(id, ana)).data.imagen);
    const codigoLuis = leerQr((await pase(idLuis, luis)).data.imagen);
    assert.equal((await escanear(evento, ana, codigo)).status, 403);
    assert.equal((await escanear(evento, organizadorAjeno, codigo)).status, 404);
    assert.equal((await escanear(evento, organizador, "invalido")).data.codigo, "QR_INVALIDO");
    assert.equal((await escanear(distinto, organizador, codigo)).data.codigo, "QR_OTRO_EVENTO");
    assert.equal((await escanear(evento, organizador, codigo)).data.codigo, "ESCANEO_CERRADO");
    assert.equal((await inscritos(evento, organizadorAjeno)).status, 404);
    assert.ok((await inscritos(evento, organizador)).data.every(({ asistencia }) => asistencia.estado === "pendiente"));
    await Evento.updateOne({ _id: evento }, { $set: { fechaInicio: new Date(Date.now() - 1000) } });

    const resultados = await Promise.all([escanear(evento, organizador, codigo), escanear(evento, organizador, codigo)]);
    assert.deepEqual(resultados.map(({ status }) => status).sort(), [201, 409]);
    assert.equal(resultados.find(({ status }) => status === 409).data.codigo, "QR_YA_UTILIZADO");
    const registro = await Asistencia.findOne({ inscripcion: id });
    const cuentaOrganizadora = await Usuario.findOne({ email: "organizador@example.com" });
    assert.ok(registro.validadaPor.equals(cuentaOrganizadora._id));
    assert.equal(await Asistencia.countDocuments({ inscripcion: id }), 1);
    assert.equal((await pase(id, ana)).data.codigo, "QR_YA_UTILIZADO");
    const lista = (await inscritos(evento, organizador)).data;
    const fila = lista.find(({ _id }) => _id === id);
    assert.deepEqual(fila.asistencia, { estado: "registrada", fechaAsistencia: registro.fechaAsistencia.toISOString() });
    assert.equal(fila.estado, "confirmada");
    assert.deepEqual(Object.keys(fila.usuario).sort(), ["_id", "email", "nombre"]);
    assert.equal(lista.find(({ _id }) => _id === idLuis).asistencia.estado, "pendiente");
    assert.equal((await pedir("GET", "/me/inscripciones", ana)).data.find(({ _id }) => _id === id).asistencia.estado, "registrada");

    const filtro = { inscripcion: { $ne: new mongoose.Types.ObjectId(idLuis) } };
    await mongoose.connection.db.command({ collMod: Asistencia.collection.name, validator: filtro });
    const { validarAsistencia } = require("../src/services/asistencia.service.ts");
    await assert.rejects(validarAsistencia(evento, cuentaOrganizadora._id, codigoLuis), { code: 121 });
    assert.equal((await Inscripcion.findById(idLuis)).qrUsadoEn, undefined);
    assert.equal(leerQr((await pase(idLuis, luis)).data.imagen), codigoLuis);
    await mongoose.connection.db.command({ collMod: Asistencia.collection.name, validator: {} });
    await Evento.updateOne({ _id: evento }, { $set: { fechaFin: new Date() } });
    assert.equal((await escanear(evento, organizador, codigoLuis)).data.codigo, "ESCANEO_CERRADO");
    assert.equal((await pedir("POST", `/eventos/${evento}/finalizar`, organizador)).data.estado, "finalizado");
    assert.equal((await pedir("POST", `/eventos/${evento}/finalizar`, organizador)).status, 200);
    assert.equal((await pedir("GET", `/eventos/${evento}`)).status, 404);
    assert.equal((await inscritos(evento, organizador)).data.find(({ _id }) => _id === id).asistencia.estado, "registrada");
  });

  await t.test("al cancelar un evento se revocan sus pases y se cierran las inscripciones en la misma transacción", async () => {
    const evento = await nuevoEvento(2);
    const { data: { _id: id } } = await reservar(evento, ana);
    const codigo = leerQr((await pase(id, ana)).data.imagen);
    assert.equal((await pedir("POST", `/eventos/${evento}/cancelar`, organizadorAjeno)).status, 404);
    assert.equal((await pedir("POST", `/eventos/${evento}/finalizar`, organizador)).status, 409);
    const [nueva, cancelado] = await Promise.all([reservar(evento, luis), pedir("POST", `/eventos/${evento}/cancelar`, organizador)]);
    assert.ok([201, 404].includes(nueva.status));
    assert.equal(cancelado.data.estado, "cancelado");
    assert.equal(cancelado.data.cuposOcupados, 0);
    assert.equal(await Inscripcion.countDocuments({ evento, estado: "confirmada" }), 0);
    assert.equal((await pase(id, ana)).data.codigo, "INSCRIPCION_CANCELADA");
    assert.equal((await escanear(evento, organizador, codigo)).data.codigo, "INSCRIPCION_CANCELADA");
    assert.equal((await pedir("GET", `/eventos/${evento}`)).status, 404);
    assert.equal((await reservar(evento, ana)).status, 404);
  });

  await t.test("solo el correo invitado puede ver y reservar un evento privado", async () => {
    const evento = await nuevoEvento(1, false, "invitacion");
    const envio = `/organizador/eventos/${evento}/invitaciones`;
    const detalle = `/me/invitaciones/${evento}/evento`;
    const invitar = (email, cookie = organizador) => pedir("POST", envio, cookie, { email });
    assert.equal((await invitar("ana@example.com")).status, 409);
    assert.equal((await pedir("POST", `/eventos/${evento}/publicar`, organizador)).status, 200);
    assert.equal((await pedir("PATCH", `/eventos/${evento}`, organizador, { visibilidad: "publico" })).status, 409);
    assert.equal((await pedir("GET", `/eventos/${evento}`, ana)).status, 404);
    const catalogo = await pedir("GET", "/eventos?limite=50");
    assert.ok(catalogo.data.every(({ _id }) => _id !== evento));
    assert.equal((await pedir("GET", detalle)).status, 401);
    assert.equal((await reservar(evento, ana)).status, 404);
    assert.equal((await invitar("ana@example.com", organizadorAjeno)).status, 404);
    assert.equal((await invitar("ana@example.com", ana)).status, 403);
    assert.equal((await pedir("GET", envio, organizadorAjeno)).status, 404);
    const invitada = await invitar(" ANA@Example.com ");
    assert.equal(invitada.status, 201);
    assert.equal(invitada.data.email, "ana@example.com");
    assert.equal((await invitar("ana@example.com")).status, 409);
    assert.equal((await pedir("GET", envio, organizador)).data.length, 1);
    assert.equal((await pedir("GET", detalle, luis)).status, 404);
    assert.equal((await reservar(evento, luis)).status, 404);
    assert.deepEqual((await pedir("GET", "/me/invitaciones", luis)).data, []);
    const [recibida] = (await pedir("GET", "/me/invitaciones", ana)).data;
    assert.equal(recibida.evento._id, evento);
    assert.equal(recibida.inscrito, false);
    assert.equal((await pedir("GET", detalle, ana)).status, 200);
    assert.equal((await Evento.findById(evento)).cuposOcupados, 0);

    assert.equal((await invitar("futura@example.com")).status, 201);
    const futura = await cuenta("futura");
    assert.equal((await pedir("GET", detalle, futura)).status, 200);
    const reserva = await reservar(evento, ana);
    assert.equal(reserva.status, 201);
    assert.equal((await reservar(evento, futura)).status, 409);
    assert.equal((await pedir("GET", "/me/invitaciones", ana)).data[0].inscrito, true);
    assert.equal((await pase(reserva.data._id, ana)).status, 200);
    assert.equal((await cancelar(reserva.data._id, ana)).status, 200);
    assert.equal((await pedir("GET", "/me/invitaciones", ana)).data[0].inscrito, false);
    assert.equal((await reservar(evento, futura)).status, 201);
    assert.equal((await pedir("POST", `/eventos/${evento}/cancelar`, organizador)).status, 200);
    assert.equal((await pedir("GET", detalle, futura)).status, 404);
    assert.equal((await pedir("GET", "/me/invitaciones", futura)).data[0].evento.estado, "cancelado");
    const cuentaFutura = await Usuario.findOne({ email: "futura@example.com" });
    assert.equal(await Notificacion.countDocuments({ usuario: cuentaFutura._id, evento, tipo: "evento_cancelado" }), 1);
  });

  await t.test("restablece la contraseña con un enlace temporal de un solo uso e invalida las sesiones", async () => {
    const correo = "restablecer@example.com";
    const passwordOriginal = "clave de demostración";
    assert.equal((await pedir("POST", "/auth/registro", undefined, { nombre: "Recuperación", email: correo, password: passwordOriginal })).status, 201);
    const sesion = await pedir("POST", "/auth/login", undefined, { email: correo, password: passwordOriginal });
    const smtp = config.SMTP;
    config.SMTP = undefined;
    assert.equal((await pedir("POST", "/auth/recuperar", undefined, { email: correo })).status, 503);
    assert.equal((await pedir("POST", "/auth/recuperar", undefined, { email: "no-existe@example.com" })).status, 503);
    config.SMTP = smtp;
    const inexistente = await pedir("POST", "/auth/recuperar", undefined, { email: "no-existe@example.com" });
    const solicitud = await pedir("POST", "/auth/recuperar", undefined, { email: correo.toUpperCase() });
    assert.equal(inexistente.status, 202);
    assert.deepEqual(inexistente.data, solicitud.data);
    assert.equal(correos.length, 1);
    assert.equal(correos[0].to, correo);
    assert.deepEqual((await pedir("POST", "/auth/recuperar", undefined, { email: correo })).data, solicitud.data);
    assert.equal(correos.length, 1, "la solicitud frecuente no envía otro correo");
    const url = new URL(/https?:\/\/[^\s<]+/.exec(correos[0].text)[0]);
    const token = new URLSearchParams(url.hash.split("?")[1]).get("token");
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    const reset = await pedir("POST", "/auth/restablecer", undefined, { token, password: "contraseña nueva y segura" });
    assert.equal(reset.status, 204);
    assert.equal(await RecuperacionContrasena.countDocuments({ usadaEn: { $ne: null } }), 1);
    assert.equal((await pedir("POST", "/auth/restablecer", undefined, { token, password: "otra contraseña distinta" })).status, 400);
    assert.equal((await pedir("GET", "/me", sesion.cookie)).status, 401);
    assert.equal((await pedir("POST", "/auth/login", undefined, { email: correo, password: passwordOriginal })).status, 401);
    assert.equal((await pedir("POST", "/auth/login", undefined, { email: correo, password: "contraseña nueva y segura" })).status, 200);
    const usuaria = await Usuario.findOne({ email: correo });
    await RecuperacionContrasena.deleteMany({ usuario: usuaria._id });
    await pedir("POST", "/auth/recuperar", undefined, { email: correo });
    const vencida = new URL(/https?:\/\/[^\s<]+/.exec(correos[1].text)[0]);
    const tokenVencido = new URLSearchParams(vencida.hash.split("?")[1]).get("token");
    await RecuperacionContrasena.updateOne({ usuario: usuaria._id }, { $set: { expiraEn: new Date(Date.now() - 1000) } });
    assert.equal((await pedir("POST", "/auth/restablecer", undefined, { token: tokenVencido, password: "nueva clave igualmente segura" })).status, 400);
    assert.equal((await pedir("POST", "/auth/recuperar", undefined, { email: "malformado" })).status, 400);
  });

  await t.test("actualiza nombre y correo normalizado sin conceder otro rol", async () => {
    const { data: registro } = await pedir("POST", "/auth/registro", undefined, {
      nombre: "Perfil de prueba", email: "perfil@example.com", password: "clave de demostración", rol: "participante",
    });
    const { cookie } = await pedir("POST", "/auth/login", undefined, { email: "perfil@example.com", password: "clave de demostración" });
    const respuesta = await pedir("PATCH", "/me", cookie, { nombre: "Perfil actualizado", email: " NUEVO@example.com " });
    assert.equal(respuesta.status, 200);
    assert.deepEqual(respuesta.data, { _id: registro._id, nombre: "Perfil actualizado", email: "nuevo@example.com", rol: "participante" });
    assert.equal((await pedir("PATCH", "/me", cookie, { rol: "organizador" })).status, 400);
    assert.equal((await pedir("GET", "/me", cookie)).data.email, "nuevo@example.com");
    assert.equal((await pedir("POST", "/auth/login", undefined, { email: "nuevo@example.com", password: "clave de demostración" })).status, 200);
  });

  await t.test("filtra el catálogo por texto, categoría, rango de fecha y disponibilidad", async () => {
    const conCupo = await nuevoEvento(2);
    const sinCupo = await nuevoEvento(1);
    await Evento.updateOne({ _id: conCupo }, { $set: { categorias: ["diseño"] } });
    await Evento.updateOne({ _id: sinCupo }, { $set: { categorias: ["diseño"] } });
    assert.equal((await reservar(sinCupo, ana)).status, 201);
    const consulta = await pedir("GET", "/eventos?q=prueba&categoria=diseño&disponible=true");
    assert.equal(consulta.status, 200);
    assert.ok(consulta.data.some(({ _id }) => _id === conCupo));
    assert.ok(!consulta.data.some(({ _id }) => _id === sinCupo));
    const ayer = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const mañana = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    assert.equal((await pedir("GET", `/eventos?desde=${mañana}&hasta=${ayer}`)).status, 400);
    assert.equal((await pedir("GET", "/eventos?desde=2026-02-30")).status, 400);
    assert.equal((await pedir("GET", "/eventos?disponible=quizas")).status, 400);
    assert.equal((await pedir("GET", "/eventos?q=prueba&limite=500")).status, 400);
  });

  await t.test("calcula automáticamente la fase del evento publicado y cierra inscripciones al iniciar", async () => {
    const evento = await nuevoEvento(2);
    assert.equal((await pedir("GET", `/eventos/${evento}`)).data.fase, "proximo");
    await Evento.updateOne({ _id: evento }, { $set: { fechaInicio: new Date(Date.now() - 1000), fechaFin: new Date(Date.now() + 60000) } });
    const enCurso = await pedir("GET", `/eventos/${evento}`);
    assert.equal(enCurso.data.fase, "en_curso");
    assert.equal(enCurso.data.inscripcionesAbiertas, false);
    assert.equal((await reservar(evento, ana)).status, 409);
    await Evento.updateOne({ _id: evento }, { $set: { fechaFin: new Date(Date.now() - 1000) } });
    assert.equal((await pedir("GET", `/eventos/${evento}`)).data.fase, "finalizado");
    assert.equal((await Evento.findById(evento)).estado, "publicado", "la fase temporal se deriva de las fechas; los estados manuales prevalecen");
  });

  await t.test("permite registrar asistencia manual, calcula reportes y exporta CSV solo para el organizador", async () => {
    const dashboardAntes = (await pedir("GET", "/organizador/resumen", organizador)).data;
    const evento = await nuevoEvento(2);
    const { data: reserva } = await reservar(evento, ana);
    const notificacion = await Notificacion.findOne({ usuario: (await Usuario.findOne({ email: "ana@example.com" }))._id, tipo: "inscripcion_confirmada" });
    assert.ok(notificacion.mensaje.includes("Taller de prueba"));
    const noLeidasAntes = await Notificacion.countDocuments({ usuario: notificacion.usuario, leidaEn: null });
    const personal = await pedir("GET", "/me/notificaciones", ana);
    assert.equal(personal.status, 200);
    assert.equal(personal.data.noLeidas, noLeidasAntes);
    assert.equal((await pedir("PATCH", `/me/notificaciones/${notificacion._id}/leer`, luis)).status, 404);
    assert.equal((await pedir("PATCH", `/me/notificaciones/${notificacion._id}/leer`, ana)).status, 204);

    assert.equal((await pedir("PATCH", `/eventos/${evento}`, organizador, { titulo: "Cambio solo de título" })).status, 200);
    const anaId = (await Usuario.findOne({ email: "ana@example.com" }))._id;
    const avisosCambio = await Notificacion.countDocuments({ usuario: anaId, evento, tipo: "evento_modificado" });
    assert.equal(avisosCambio, 0, "guardar los mismos datos no debe enviar una notificación duplicada");
    const nuevaUbicacion = { direccion: "Avenida nueva 25", ciudad: "Tulancingo" };
    assert.equal((await pedir("PATCH", `/eventos/${evento}`, organizador, { ubicacion: nuevaUbicacion })).status, 200);
    assert.equal(await Notificacion.countDocuments({ usuario: anaId, evento, tipo: "evento_modificado" }), 1);

    assert.equal((await manual(evento, ana, reserva._id)).status, 403);
    assert.equal((await manual(evento, organizadorAjeno, reserva._id)).status, 404);
    assert.equal((await manual(evento, organizador, "invalido")).status, 400);
    await Evento.updateOne({ _id: evento }, { $set: { fechaInicio: new Date(Date.now() - 1000) } });
    const entrada = await manual(evento, organizador, reserva._id);
    assert.equal(entrada.status, 201);
    assert.equal(entrada.data.metodo, "manual");
    assert.equal((await manual(evento, organizador, reserva._id)).data.codigo, "QR_YA_UTILIZADO");
    const inscritos = await pedir("GET", `/eventos/${evento}/inscripciones`, organizador);
    assert.deepEqual(inscritos.data[0].asistencia, { estado: "registrada", fechaAsistencia: entrada.data.fechaAsistencia });
    const stats = await pedir("GET", `/organizador/eventos/${evento}/estadisticas`, organizador);
    assert.deepEqual(stats.data, { inscritosConfirmados: 1, asistentes: 1, lugaresDisponibles: 1, porcentajeOcupacion: 50, porcentajeAsistencia: 100 });
    assert.equal((await pedir("GET", `/organizador/eventos/${evento}/estadisticas`, organizadorAjeno)).status, 404);
    const csv = await fetch(`${base}/organizador/eventos/${evento}/inscripciones.csv`, { headers: { Authorization: organizador } });
    assert.equal((await fetch(`${base}/organizador/eventos/${evento}/inscripciones.csv`, { headers: { Cookie: organizadorAjeno } })).status, 404);
    assert.equal(csv.status, 200);
    const contenido = await csv.text();
    assert.match(csv.headers.get("content-type"), /text\/csv/);
    assert.match(contenido, /manual/);
    assert.match(contenido, /ana@example\.com/);
    const dashboard = await pedir("GET", "/organizador/resumen", organizador);
    assert.equal(dashboard.data.eventos, dashboardAntes.eventos + 1);
    assert.equal(dashboard.data.inscripcionesConfirmadas, dashboardAntes.inscripcionesConfirmadas + 1);
    assert.equal(dashboard.data.asistenciasRegistradas, dashboardAntes.asistenciasRegistradas + 1);
    assert.equal((await pedir("GET", "/organizador/resumen", organizadorAjeno)).data.eventos, 0);
  });

  await t.test("revierte el cupo si MongoDB rechaza guardar la inscripción", async () => {
    const evento = await nuevoEvento(1);
    const usuario = await Usuario.findOne({ email: "ana@example.com" });
    const db = mongoose.connection.db;
    await db.command({ collMod: Inscripcion.collection.name, validator: { evento: { $ne: new mongoose.Types.ObjectId(evento) } } });
    await assert.rejects(reservarCupo(evento, usuario, crearServicioPases(claveQr)), { code: 121 });
    assert.equal((await Evento.findById(evento)).cuposOcupados, 0);
    assert.equal(await Inscripcion.countDocuments({ evento }), 0);
  });
});
