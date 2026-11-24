import { app } from "./app";
import { config } from "./config/env";
import { connectDatabase } from "./config/database";

async function initializeApp(): Promise<void> {
    await connectDatabase();

    app.listen(config.PORT, () => {
        console.log(`Server available in http://localhost:${config.PORT}`);
    });
}

initializeApp().catch((error: unknown) => {
    console.error("No se pudo iniciar la aplicación:", error);
    process.exitCode = 1;
});
