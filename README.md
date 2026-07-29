# Registro de libros por ISBN

Aplicación web estática para publicar en **GitHub Pages**. Permite:

- Escanear códigos ISBN-10 e ISBN-13 con la cámara.
- Validar el dígito verificador del ISBN.
- Consultar automáticamente título, autor, editorial, portada y otros datos en Open Library.
- Corregir o completar los datos antes de guardar.
- Registrar los libros en una hoja de Google Sheets mediante Google Apps Script.
- Aumentar automáticamente la cantidad si el ISBN ya existe.
- Exportar a CSV los registros enviados durante la sesión.

## Archivos

- `index.html`: interfaz.
- `styles.css`: diseño adaptable a computador y celular.
- `app.js`: escáner, validación, consulta y envío.
- `Code.gs`: backend de Google Apps Script.
- `.nojekyll`: evita el procesamiento de Jekyll en GitHub Pages.

## 1. Crear la base de datos en Google Sheets

1. Crea una hoja de cálculo nueva en Google Sheets.
2. Abre **Extensiones > Apps Script**.
3. Borra el contenido de `Code.gs`.
4. Copia y pega el contenido del archivo `Code.gs` incluido en este proyecto.
5. Guarda el proyecto.

La pestaña `Libros` y sus encabezados se crearán automáticamente con el primer registro.

## 2. Publicar Google Apps Script

1. En Apps Script, selecciona **Implementar > Nueva implementación**.
2. En tipo de implementación, selecciona **Aplicación web**.
3. En **Ejecutar como**, selecciona **Yo**.
4. En **Quién tiene acceso**, selecciona la alternativa que permita usar la aplicación desde los dispositivos autorizados. Para una página pública de GitHub Pages normalmente se requiere acceso para cualquier usuario.
5. Pulsa **Implementar**.
6. Autoriza el acceso a Google Sheets.
7. Copia la URL terminada en `/exec`.

Cada vez que modifiques `Code.gs`, crea una versión nueva o edita la implementación para que los cambios queden activos.

## 3. Publicar la página en GitHub

1. Crea un repositorio nuevo en GitHub, por ejemplo `registro-isbn`.
2. Sube `index.html`, `styles.css`, `app.js` y `.nojekyll` a la raíz del repositorio.
3. Abre **Settings > Pages**.
4. En **Build and deployment**, selecciona **Deploy from a branch**.
5. Selecciona la rama `main` y la carpeta `/ (root)`.
6. Guarda la configuración.
7. GitHub mostrará una dirección similar a:
   `https://TU-USUARIO.github.io/registro-isbn/`

GitHub Pages usa HTTPS, requisito necesario para que los navegadores permitan acceder a la cámara.

## 4. Conectar la página con Google Sheets

1. Abre la página publicada.
2. En la sección **Configuración**, pega la URL de Apps Script terminada en `/exec`.
3. Pulsa **Guardar URL**.
4. La dirección quedará almacenada solamente en ese navegador.
5. Inicia la cámara, escanea un ISBN, revisa los datos y pulsa **Guardar libro**.

## Consideraciones

- La consulta bibliográfica depende de Open Library. Algunos ISBN pueden no tener información completa.
- El lector usa la biblioteca `html5-qrcode` desde un CDN, por lo que requiere conexión a internet.
- La página no contiene contraseñas ni credenciales de Google.
- Una implementación pública de Apps Script puede recibir envíos de cualquier persona que conozca la URL. Para una biblioteca interna, conviene limitar la distribución de la página y revisar periódicamente la hoja.
- El navegador puede mostrar el envío como realizado aunque no pueda leer la respuesta del servidor, debido al modo de compatibilidad usado para evitar restricciones CORS. Verifica el primer registro directamente en Google Sheets.
