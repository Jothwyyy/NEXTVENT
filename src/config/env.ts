import "dotenv/config";

type NodeEnv = "development" | "test" | "production";

export class Config {
  readonly PORT: number;
  readonly NODE_ENV: NodeEnv;
  readonly MONGODB_URI: string;

  constructor(private readonly environment: NodeJS.ProcessEnv = process.env) {
    this.PORT = this.getPort();
    this.NODE_ENV = this.getNodeEnv();
    this.MONGODB_URI = this.getRequiredEnv("MONGODB_URI");
  }

  private getRequiredEnv(name: string): string {
    const value = this.environment[name]?.trim();

    if (!value) {
      throw new Error(`La variable de entorno ${name} es obligatoria.`);
    }

    return value;
  }

  private getPort(): number {
    const value = this.environment.PORT?.trim() ?? "3000";
    const port = Number(value);

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("PORT debe ser un número entero entre 1 y 65535.");
    }

    return port;
  }

  private getNodeEnv(): NodeEnv {
    const value = this.environment.NODE_ENV?.trim() ?? "development";

    if (value !== "development" && value !== "test" && value !== "production") {
      throw new Error("NODE_ENV debe ser development, test o production.");
    }

    return value;
  }
}

export const config = new Config();
