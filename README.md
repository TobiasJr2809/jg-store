# J&G Store

Tienda en línea de tecnología y accesorios en Barranquilla, Colombia. El cliente elige sus productos en el sitio, completa sus datos y envía el pedido ya armado al chat de WhatsApp del negocio.

Es un **proyecto real en producción**, creado para mi negocio personal.

**Sitio en vivo:** https://jg-store-2f14f.web.app/

<p align="center">
  <img src="docs/screenshot-desktop.png" alt="J&G Store en escritorio" width="640">
  <img src="docs/screenshot-mobile.png" alt="J&G Store en iPhone 16" width="180">
</p>

## Qué problema resuelve

El negocio atiende sus ventas por WhatsApp. Esta web ofrece un catálogo ordenado donde el cliente ve los productos, arma su pedido y llega al chat con toda la información lista, sin tener que escribirla a mano.

## Funcionalidades

- Catálogo de AirPods, smartwatches, cargadores, power banks, bafles, diademas, cases para celular y cases para audífonos, de varias marcas.
- Secciones de catálogo, combos, garantía y opiniones, con información de envíos y medios de pago.
- Carrito con contador y botón flotante de WhatsApp.
- Selección de productos y armado del pedido.
- Formulario de datos del cliente y redirección a WhatsApp con el resumen del pedido.
- **Privacidad:** el sitio no guarda datos personales de los clientes. El pedido se arma en el navegador y se envía por WhatsApp.
- **Panel de administración** protegido con Firebase Authentication: permite crear, editar y eliminar productos, y crear, editar y eliminar combos armados con los productos ya registrados.
- Diseño pensado primero para móviles, con atención a la accesibilidad.
- Optimización de rendimiento: caché, carga optimizada de fuentes y carga diferida de imágenes.
- SEO: metaetiquetas, Open Graph y verificación de Google Search Console.

## Flujo del pedido

1. El cliente explora el catálogo y elige sus productos.
2. Completa sus datos en el formulario.
3. El sitio arma el mensaje con el resumen del pedido.
4. Se abre el chat de WhatsApp del negocio con la información lista para enviar.

## Tecnologías

| Área | Herramientas |
| --- | --- |
| Interfaz | React 19, React Router 7, Vite 8, JavaScript, CSS |
| Backend como servicio | Firebase (SDK 12): Hosting, Firestore y Authentication (para el panel de administración) |
| Despliegue continuo | GitHub Actions |
| Calidad de código | Oxlint |
| Optimización de imágenes | sharp (script en `scripts/`) |

## Flujo de trabajo y despliegue

- Desarrollo en la rama `dev` y cambios a `main` mediante pull requests.
- Tres workflows de GitHub Actions:
  - `preview-pr.yml`: genera una vista previa de cada pull request.
  - `deploy-dev.yml`: despliega la rama `dev` al proyecto de Firebase de desarrollo.
  - `deploy-prod.yml`: despliega la rama `main` al proyecto de producción y, antes de compilar, verifica que las claves correspondan al proyecto correcto.
- Dos proyectos de Firebase separados (desarrollo y producción), para probar sin tocar la tienda real.
- La configuración de Firebase y las cuentas de servicio están en los secretos de GitHub. Las variables esperadas se describen en `.env.example`; los valores reales no se suben al repositorio.

## Ejecutar el proyecto en local

```bash
git clone https://github.com/TobiasJr2809/jg-store.git
cd jg-store
npm install
cp .env.example .env   # completa los valores con tu propio proyecto de Firebase
npm run dev
```

Otros comandos:

- `npm run build`: genera la versión de producción.
- `npm run build:dev`: genera la versión en modo desarrollo.
- `npm run preview`: previsualiza la versión generada.
- `npm run lint`: revisa el código con Oxlint.

## Estructura del proyecto

```
.github/workflows/   Vista previa de pull requests y despliegue a desarrollo y producción
public/              Archivos estáticos (imágenes, verificación de Search Console)
scripts/             optimizar-imagenes.mjs: optimiza las imágenes con sharp
src/                 Código de la aplicación
```

## Decisiones y aprendizajes

- **WhatsApp en lugar de guardar pedidos:** es el canal que ya usa el negocio, y evita almacenar datos personales de los clientes.
- **Firebase solo donde hace falta:** Firestore y Authentication se usan para la parte de administración, y las reglas de seguridad de Firebase controlan quién puede escribir.
- **Rendimiento en móvil:** la mayoría de los clientes llega desde el celular, así que prioricé el tamaño de las imágenes, la caché y la carga diferida.
- **Entornos separados y despliegue automático:** permite probar primero en un proyecto de desarrollo y en vistas previas de cada pull request antes de llegar a producción.

## Autor

**Gustavo Andrés Tobias Vargas** · Tecnólogo en Análisis y Desarrollo de Software · Barranquilla, Colombia
[LinkedIn](https://www.linkedin.com/in/gustavo-andr%C3%A9s-tobias-vargas-85b860332/) · [GitHub](https://github.com/TobiasJr2809)

## Licencia

Código publicado con fines de demostración y portafolio. Todos los derechos reservados.
