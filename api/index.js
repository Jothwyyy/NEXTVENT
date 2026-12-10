const { crearApp } = require("../dist/app");
const { config } = require("../dist/config/env");
const { inicializarBackend } = require("../dist/config/initialize");

const app = crearApp({
  origenWeb: config.WEB_ORIGIN,
  cookieSegura: true,
  claveQr: config.claveQr(),
});

module.exports = async function api(req, res) {
  try {
    await inicializarBackend();
    app(req, res);
  } catch (error) {
    console.error("No se pudo inicializar la API en Vercel.", {
      nombre: error instanceof Error ? error.name : "Error desconocido",
      codigo: error && typeof error === "object" && "code" in error ? error.code : undefined,
    });
    if (res.headersSent) return res.end();
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify({ mensaje: "La API no pudo conectar con sus servicios. Intenta de nuevo en unos segundos." }));
  }
};
