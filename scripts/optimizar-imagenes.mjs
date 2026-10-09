// Reduce el peso de las fotos de public/images SIN cambiar sus nombres ni su formato,
// así las rutas guardadas en Firestore siguen funcionando.
// Uso (dentro de mi-tienda-react):  npm i -D sharp   y luego   node scripts/optimizar-imagenes.mjs
import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const CARPETA = 'public/images'
const ANCHO_MAXIMO = 1000 // suficiente para pantallas retina en tarjetas y ventana de producto
const OMITIR_MENORES_A_KB = 150

async function* archivos(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, e.name)
    if (e.isDirectory()) yield* archivos(ruta)
    else yield ruta
  }
}

let antes = 0
let despues = 0

for await (const ruta of archivos(CARPETA)) {
  if (!/\.(jpe?g|png|webp)$/i.test(ruta)) continue
  const original = await readFile(ruta)
  const kb = Math.round(original.length / 1024)
  if (kb < OMITIR_MENORES_A_KB) { antes += original.length; despues += original.length; continue }

  const { format } = await sharp(original).metadata()
  const base = sharp(original).rotate().resize({ width: ANCHO_MAXIMO, withoutEnlargement: true })
  let salida
  if (format === 'jpeg') salida = await base.jpeg({ quality: 80, mozjpeg: true }).toBuffer()
  else if (format === 'png') salida = await base.png({ compressionLevel: 9, palette: true, quality: 85 }).toBuffer()
  else if (format === 'webp') salida = await base.webp({ quality: 80 }).toBuffer()
  else continue

  antes += original.length
  if (salida.length < original.length) {
    await writeFile(ruta, salida)
    despues += salida.length
    console.log(`${path.basename(ruta)}: ${kb} KB -> ${Math.round(salida.length / 1024)} KB`)
  } else {
    despues += original.length
    console.log(`${path.basename(ruta)}: sin cambios`)
  }
}
console.log(`\nTotal: ${Math.round(antes / 1024)} KB -> ${Math.round(despues / 1024)} KB`)
