# NEXTVENT

## Estructura del proyecto

```text
src/
├── app.ts
├── server.ts
├── config/
│   ├── database.ts
│   └── env.ts
├── routes/
├── models/
└── controllers/
```

- `app.ts`: configuración de Express, middlewares y rutas.
- `server.ts`: conexión a la base de datos y arranque del servidor.
- `config/`: configuración de variables de entorno y MongoDB.
- `routes/`: definición de endpoints y asociación con los controladores.
- `models/`: esquemas y modelos de Mongoose.
- `controllers/`: procesamiento de peticiones, lógica y respuestas HTTP.

El flujo de una petición es: ruta → controlador → modelo → MongoDB.

Los archivos de cada funcionalidad seguirán nombres como `Evento.routes.ts`,
`Evento.ts` y `Evento.controller.ts` en sus respectivas carpetas.
