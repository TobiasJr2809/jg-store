// La autenticación se separa para que la tienda pública no descargue ese código:
// solo lo importa el panel de administración (/admin).
import { getAuth } from "firebase/auth";
import app from "./firebase";

export const auth = getAuth(app);
