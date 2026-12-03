# Duorama

Duorama es una aplicación de videollamadas para dos personas. Usa **WebRTC** para enviar audio y vídeo entre navegadores y **Socket.IO** para gestionar las salas e intercambiar los mensajes que establecen la conexión. El panel de estadísticas permite observar cómo cambia la llamada al simular distintas condiciones de red.

## Puesta en marcha

Necesitas **Node.js 18 o superior**, npm y OpenSSL para generar el certificado local.

```bash
npm ci
npm run cert
npm start
```

Abre [https://localhost:3000](https://localhost:3000). El navegador puede mostrar un aviso porque el certificado local es autofirmado. En Linux también puedes usar `./install.sh` para instalar las dependencias y generar el certificado si hace falta.

El puerto predeterminado es `3000`. Puedes cambiarlo con `PORT=3020 npm start`. Para usar un certificado propio, indica sus archivos con `SSL_KEY` y `SSL_CERT`. Si la clave está cifrada, usa también `SSL_PASSPHRASE`. Para probar desde otro dispositivo, abre la dirección HTTPS del servidor con un certificado válido para esa dirección y de confianza para el navegador.

## Hacer una llamada

1. Introduce un código de sala, tu nombre y un color de perfil. Puedes probar la cámara y el micrófono antes de entrar.
2. Comparte el enlace de la sala. La otra persona también puede entrar escribiendo el mismo código.
3. Durante la llamada, abre **Estadístiques i perfils de xarxa** para ver el bitrate de vídeo y audio enviado y recibido, el RTT (tiempo de ida y vuelta), el jitter y la pérdida de paquetes.
4. Usa el selector **Dia / Nit** para cambiar la apariencia. El navegador recuerda tu elección.

## Scripts de Linux

Ejecuta estos comandos desde la carpeta del proyecto.

| Comando | Qué hace |
| --- | --- |
| `./install.sh` | Comprueba que tienes Node.js 18 o superior, npm y OpenSSL. Si falta OpenSSL y está disponible `apt-get`, intenta instalarlo. Instala las dependencias, genera los certificados HTTPS si faltan y aplica el permiso `600` a la clave privada. |
| `./deploy.sh 3020` | Busca con `lsof` qué proceso escucha en el puerto indicado. Si el proceso es de tu usuario, intenta detenerlo y espera a que se libere el puerto. Luego inicia Duorama en segundo plano y crea `server-3020.log` y `.server-3020.pid`. Usa un puerto reservado para Duorama, ya que el script puede detener cualquier proceso tuyo que lo esté usando. |
| `./stop.sh 3020` | Detiene el proceso que escucha en ese puerto y elimina sus archivos de registro y PID. Si el proceso sigue escuchando tras un segundo, intenta cerrarlo a la fuerza. Sin puerto, deduce los puertos a partir de los archivos PID y de registro. Requiere `lsof` para localizar los procesos. |
| `./clean.sh` | Borra `node_modules`. Si encuentra los certificados HTTPS locales, pregunta si quieres borrarlos. Responde `s` o `si` para eliminarlos, o pulsa Intro para conservarlos. Usa `./install.sh` para volver a instalar las dependencias y regenerar los certificados si se borraron. |
| `./netem.sh help` | Muestra los perfiles y ejemplos de simulación de red. Puedes consultar el estado con `status`, aplicar un perfil con `sudo` y retirar las limitaciones con `sudo ./netem.sh off` sobre la misma interfaz. |

### Probar la calidad de red

En Linux, `netem.sh` usa `tc` del paquete `iproute2` para limitar el tráfico saliente de la interfaz elegida. Por defecto afecta al tráfico UDP. Para una prueba entre dos pestañas del mismo equipo, usa `lo`.

La sintaxis es `sudo ./netem.sh <perfil> [interfaz|auto] [IPv4_destino]`. Si omites la interfaz o usas `auto`, el script la detecta a partir de la ruta de red. Puedes indicar una IPv4 para limitar solo el tráfico hacia ese dispositivo. Con `sudo NETEM_SCOPE=all ./netem.sh <perfil>` también se limita el tráfico TCP.

```bash
sudo ./netem.sh wifi lo
./netem.sh status lo
sudo ./netem.sh 3g lo
sudo ./netem.sh off lo
```

Puedes consultar los perfiles con `./netem.sh help`. En el panel derecho de Duorama, selecciona el perfil que hayas aplicado en la terminal para agrupar las muestras del gráfico comparativo. Puedes pausar la toma de datos mientras cambias de perfil.

## Organización del código

| Ruta | Contenido |
| --- | --- |
| `server.js` | Arranque del servidor HTTP o HTTPS y configuración de Express y Socket.IO. |
| `server/` | Gestión de salas y reenvío de mensajes de señalización. |
| `public/` | Interfaz, controles de cámara y audio, conexión WebRTC, estadísticas y gráficos. |
| `netem.sh` | Perfiles de red para simular retardo, pérdida y límites de ancho de banda. |
