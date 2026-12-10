import mongoose from "mongoose";
import type { ClientSession } from "mongoose";

export function transaccion<T>(operacion: (sesion: ClientSession) => Promise<T>) {
  return mongoose.connection.transaction(operacion, {
    readConcern: { level: "snapshot" },
    writeConcern: { w: "majority" },
  });
}
