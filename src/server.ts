import { resolve } from "node:path";
import { crearApp } from "./app";
import { config } from "./config/env";
import { inicializarBackend } from "./config/initialize";

async function initializeApp(): Promise<void> {
    const app = crearApp({ origenWeb: config.WEB_ORIGIN, cookieSegura: config.NODE_ENV === "production", claveQr: config.claveQr(), frontend: resolve(__dirname, "../frontend/dist") });
    await inicializarBackend();

    app.listen(config.PORT, () => {
        console.log(`Server available in http://localhost:${config.PORT}`);
    });
}

initializeApp().catch((error: unknown) => {
    console.error("No se pudo iniciar la aplicación:", error);
    process.exitCode = 1;
});
