import "dotenv/config";

type NodeEnv = "development" | "test" | "production";

export class Config {
  readonly PORT: number;
  readonly NODE_ENV: NodeEnv;
  readonly MONGODB_URI: string;
  readonly MONGODB_DATABASE: string;
  readonly WEB_ORIGIN: string;
  readonly SMTP: { host: string; port: number; secure: boolean; user: string; password: string; from: string } | undefined;

  constructor(private readonly environment: NodeJS.ProcessEnv = process.env) {
    this.PORT = this.getPort();
    this.NODE_ENV = this.getNodeEnv();
    this.MONGODB_URI = this.getRequiredEnv("MONGODB_URI");
    this.MONGODB_DATABASE = this.environment.MONGODB_DATABASE?.trim() ?? "nextvent_mvp";
    if (!/^[a-zA-Z0-9_-]{1,63}$/.test(this.MONGODB_DATABASE)) {
      throw new Error("MONGODB_DATABASE debe tener entre 1 y 63 caracteres alfanuméricos, guiones o guiones bajos.");
    }
    this.WEB_ORIGIN = this.getWebOrigin();
    this.SMTP = this.getSmtp();
  }

  private getSmtp(): Config["SMTP"] {
    const names = ["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "MAIL_FROM"] as const;
    const provided = names.filter((name) => Boolean(this.environment[name]?.trim()));
    const portText = this.environment.SMTP_PORT?.trim();
    if (provided.length === 0 && !portText) {
      return undefined;
    }
    if (provided.length !== names.length || !portText) {
      throw new Error("Configura SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD y MAIL_FROM juntos.");
    }
    const port = Number(portText);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("SMTP_PORT debe estar entre 1 y 65535.");
    const secureText = this.environment.SMTP_SECURE?.trim().toLowerCase();
    if (secureText && secureText !== "true" && secureText !== "false") throw new Error("SMTP_SECURE debe ser true o false.");
    const from = this.environment.MAIL_FROM!.trim();
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(from)) throw new Error("MAIL_FROM debe ser una dirección de correo válida.");
    return {
      host: this.environment.SMTP_HOST!.trim(),
      port,
      secure: secureText === "true" || (!secureText && port === 465),
      user: this.environment.SMTP_USER!.trim(),
      password: this.environment.SMTP_PASSWORD!,
      from,
    };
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

  private getWebOrigin(): string {
    const hostVercel = this.environment.VERCEL_ENV === "production"
      ? this.environment.VERCEL_PROJECT_PRODUCTION_URL ?? this.environment.VERCEL_URL
      : undefined;
    const origenVercel = this.environment.VERCEL === "1" && hostVercel
      ? `https://${hostVercel.replace(/^https?:\/\//, "")}`
      : undefined;
    const vistaPreviaVercel = this.environment.VERCEL === "1" && this.environment.VERCEL_ENV === "preview" && this.environment.VERCEL_URL
      ? `https://${this.environment.VERCEL_URL}`
      : undefined;
    const valor = this.environment.WEB_ORIGIN?.trim() || origenVercel || vistaPreviaVercel || (this.NODE_ENV === "production" ? "" : `http://localhost:${this.PORT}`);
    const url = URL.canParse(valor) ? new URL(valor) : null;
    if (!url || valor !== url.origin || !["http:", "https:"].includes(url.protocol)
      || (this.NODE_ENV === "production" && url.protocol !== "https:")) {
      throw new Error("WEB_ORIGIN debe ser el origen exacto de la web, sin barra final y con HTTPS en producción.");
    }
    return url.origin;
  }

  claveQr(): Buffer {
    const valor = this.getRequiredEnv("QR_SECRET");
    if (!/^[a-fA-F0-9]{64}$/.test(valor)) {
      throw new Error("QR_SECRET debe contener 32 bytes codificados como 64 caracteres hexadecimales.");
    }
    return Buffer.from(valor, "hex");
  }
}

export const config = new Config();
