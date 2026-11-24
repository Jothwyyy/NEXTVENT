import moongose from "mongoose"
import { config } from "./env"

export async function connectDatabase(): Promise<void> {
    await moongose.connect(config.MONGODB_URI);

    console.log("Conexion establecida");
}