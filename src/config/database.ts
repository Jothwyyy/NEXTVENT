import mongoose from "mongoose"
import { config } from "./env"

export async function connectDatabase(): Promise<void> {
    await mongoose.connect(config.MONGODB_URI, {
        dbName: config.MONGODB_DATABASE,
        maxPoolSize: process.env.VERCEL === "1" ? 5 : 20,
        serverSelectionTimeoutMS: 10000,
    });

    console.log("Conexion establecida");
}

export async function verificarSoporteTransacciones(): Promise<void> {
    const topologia = await mongoose.connection.db?.admin().command({ hello: 1 });
    if (!topologia?.setName && topologia?.msg !== "isdbgrid") {
        throw new Error("Las inscripciones requieren MongoDB Atlas o un MongoDB con replica set.");
    }
}
