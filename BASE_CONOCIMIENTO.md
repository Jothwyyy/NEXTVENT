# BASE DE CONOCIMIENTO — NEXTVENT

**Fecha:** 17/11/2026\
**Proyecto:** NEXTVENT\
**Entorno:** Node.js, Express, Mongoose y MongoDB Atlas

## Objetivo

Reunir los errores de conexión y dependencias más comunes durante la configuración de NEXTVENT, identificar su causa probable y registrar los pasos para resolverlos y verificar la solución.

## Configuración que se debe revisar

- La URI de MongoDB se configura con la variable `MONGODB_URI` en el entorno del backend.
- Las credenciales usadas en la URI corresponden a un usuario de base de datos de Atlas, no a la cuenta con la que se inicia sesión en la página de MongoDB.
- El archivo `.env` contiene valores locales y no debe publicarse ni incluirse en capturas. `.env.example` sirve como plantilla sin secretos.
- Los paquetes de Node.js deben instalarse desde la raíz del proyecto, donde se encuentran `package.json` y `package-lock.json`.

## Caso 1 — `bad auth : authentication failed`

**Síntoma:** la aplicación alcanza el servicio de Atlas, pero Atlas rechaza la autenticación.

**¿Cuál es la causa probable?**\
El nombre de usuario o la contraseña del usuario de base de datos son incorrectos o están desactualizados. También puede ocurrir si una contraseña con caracteres especiales no está codificada correctamente dentro de la URI.

**¿Dónde debe revisarse?**

1. En MongoDB Atlas, abrir **Security → Database Access** y confirmar que el usuario de base de datos existe y tiene acceso a la base requerida.
2. Revisar `MONGODB_URI` en el `.env` local del backend y comprobar que usa ese usuario y la contraseña vigente.
3. Confirmar que se está cargando la variable correcta mediante `dotenv`.

**¿Cuál sería la solución?**\
Restablecer o corregir las credenciales del usuario de base de datos, actualizar `MONGODB_URI` y reiniciar el proceso. Si la contraseña contiene caracteres reservados para URI, codificarlos con `encodeURIComponent` antes de insertarlos en la cadena.

**Verificación:** volver a iniciar la aplicación y confirmar que la conexión se establece. No imprimir la URI completa ni la contraseña en la consola o en el reporte.

## Caso 2 — `Could not connect to any servers in your MongoDB Atlas cluster`

**Síntoma:** el cliente no logra establecer una conexión con ninguno de los nodos del clúster.

**¿Qué componente está fallando?**\
La comunicación entre el backend y el clúster: puede ser el acceso de red, la disponibilidad del clúster, la resolución del host o una URI incorrecta. Este mensaje por sí solo no indica un error en un Schema de Mongoose.

**¿Qué debe verificarse en Atlas?**

- Que el clúster esté activo y disponible.
- Que la dirección IP pública desde la que sale el backend esté permitida en **Security → Network Access**.
- Que el usuario de base de datos tenga acceso a la base correspondiente en **Security → Database Access**.
- Que se haya copiado la URI del clúster correcto y que el host se resuelva desde la red de desarrollo.

**¿Cómo corregirlo?**\
Agregar la IP pública vigente o el rango autorizado en Network Access, esperar a que la regla esté activa y confirmar el estado del clúster. Revisar y corregir la URI si corresponde. Si se usa VPN o cambia la red, volver a comprobar la IP de salida. No dejar una regla abierta a todas las IP como configuración permanente.

**Verificación:** volver a ejecutar el backend desde la misma red y confirmar en los registros que la conexión se establece.

## Caso 3 — `Cannot find module 'mongoose'`

**Síntoma:** Node.js no puede cargar el paquete Mongoose al iniciar el proyecto.

**¿Qué significa?**\
Que el paquete no está instalado en el proyecto actual, que la instalación se hizo en otra carpeta o que el proceso se ejecuta desde una ubicación distinta a la raíz del proyecto.

**¿Qué comando debe ejecutarse?**

```bash
npm install mongoose
```

Si las dependencias ya están declaradas y se va a reconstruir la instalación completa desde el archivo de bloqueo:

```bash
npm ci
```

**¿Cómo prevenirlo?**\
Ejecutar la instalación desde la carpeta que contiene `package.json`, conservar `package-lock.json` en el proyecto e incluir las dependencias requeridas en el manifiesto. Comprobar la instalación con:

```bash
npm ls mongoose
```

## Caso 4 — `Invalid scheme, expected connection string to start with "mongodb://" or "mongodb+srv://"`

**¿Dónde está el error?**\
En el valor que recibe `mongoose.connect()`: la cadena no empieza con un esquema de MongoDB válido, o `MONGODB_URI` está vacía, mal escrita o contiene un prefijo como `http://` o `https://`.

**¿Qué debe corregirse?**\
Usar la URI copiada desde Atlas, que comienza con `mongodb+srv://`, o una URI estándar que comienza con `mongodb://`. Verificar también el nombre exacto de la variable (`MONGODB_URI`) y que `dotenv` cargue el `.env` del backend.

**¿Cómo verificar la URI?**\
Comprobar el prefijo sin mostrar la cadena completa ni credenciales:

```js
const uri = process.env.MONGODB_URI ?? "";
const esquemaValido = uri.startsWith("mongodb://") || uri.startsWith("mongodb+srv://");
console.log("Esquema MongoDB válido:", esquemaValido);
```

## Caso 5 — `Error: IP not whitelisted`

**Síntoma:** Atlas rechaza el origen de red porque la IP pública del cliente no está autorizada.

**Causa probable:** la IP desde la que se conecta el backend no aparece en la lista de acceso del proyecto Atlas, o cambió desde la última configuración.

**Solución:** abrir **Security → Network Access**, agregar la IP pública vigente o el CIDR autorizado para el entorno de desarrollo y esperar a que la regla quede activa. Después, reintentar la conexión. Mantener la lista limitada a los orígenes necesarios.

**Verificación:** confirmar que la IP autorizada coincide con la salida de red actual del backend y repetir la conexión.

## Caso 6 — `Error: Cannot find module '<paquete>'`

**Síntoma:** Node.js informa que no encuentra un módulo requerido por la aplicación. El nombre puede ser un paquete como `express`, `mongoose` o `dotenv`, o un archivo local.

**Causa probable:** la dependencia no está instalada o el import local apunta a una ruta incorrecta, con nombre o mayúsculas diferentes.

**Solución para una dependencia:** instalar el paquete desde la raíz del proyecto:

```bash
npm install <paquete>
```

Por ejemplo:

```bash
npm install express
```

**Solución para un módulo local:** comprobar que el archivo exista y corregir la ruta relativa y las mayúsculas del import. En Linux, `Usuario.ts` y `usuario.ts` son nombres distintos.

**Prevención y verificación:** registrar cada dependencia en `package.json`, conservar `package-lock.json`, ejecutar `npm ci` para reconstruir el entorno y revisar el paquete con `npm ls <paquete>`.

## Flujo breve de diagnóstico

1. Leer el mensaje exacto y distinguir autenticación, red, URI o carga de módulo.
2. Revisar `MONGODB_URI` sin exponer su valor.
3. Verificar el usuario de base de datos, la IP autorizada y el estado del clúster en Atlas.
4. Confirmar que las dependencias y los archivos locales se resuelven desde la raíz de NEXTVENT.
5. Reintentar la operación y registrar el resultado sin guardar contraseñas ni URI completas en las evidencias.
