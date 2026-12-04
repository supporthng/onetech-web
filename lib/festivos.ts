/** Fechas especiales de República Dominicana para las publicaciones de felicitación (con Valeria vestida para la ocasión). */
export type Festivo = { id: string; fecha: string; nombre: string; saludo: string; idea: string };

const dom = (y: number, m: number, cual: "ultimo") => {
  const d = new Date(Date.UTC(y, m, 0)); // último día del mes m (1-12)
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return `${y}-${String(m).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
};
const f = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export function festivosDelAno(y: number): Festivo[] {
  return [
    { id: "ano-nuevo", fecha: f(y, 1, 1), nombre: "Año Nuevo", saludo: "¡Feliz Año Nuevo!", idea: "deseos de prosperidad para los negocios en el año que empieza" },
    { id: "reyes", fecha: f(y, 1, 6), nombre: "Día de Reyes", saludo: "¡Feliz Día de Reyes!", idea: "la ilusión de los regalos y la alegría de las familias" },
    { id: "duarte", fecha: f(y, 1, 26), nombre: "Natalicio de Juan Pablo Duarte", saludo: "Honor a Duarte", idea: "el Padre de la Patria y el valor de construir algo propio" },
    { id: "san-valentin", fecha: f(y, 2, 14), nombre: "San Valentín", saludo: "¡Feliz Día del Amor y la Amistad!", idea: "el amor por lo que uno hace y por los clientes" },
    { id: "independencia", fecha: f(y, 2, 27), nombre: "Día de la Independencia", saludo: "¡Feliz Día de la Independencia!", idea: "orgullo dominicano y los emprendedores que mueven el país" },
    { id: "mujer", fecha: f(y, 3, 8), nombre: "Día Internacional de la Mujer", saludo: "¡Feliz Día de la Mujer!", idea: "las mujeres que dirigen y sostienen negocios" },
    { id: "trabajo", fecha: f(y, 5, 1), nombre: "Día del Trabajo", saludo: "¡Feliz Día del Trabajo!", idea: "homenaje a los cajeros, técnicos, vendedores y todos los que trabajan duro" },
    { id: "madres", fecha: dom(y, 5, "ultimo"), nombre: "Día de las Madres", saludo: "¡Feliz Día de las Madres!", idea: "las madres, también las que emprenden y llevan un negocio" },
    { id: "padres", fecha: dom(y, 7, "ultimo"), nombre: "Día de los Padres", saludo: "¡Feliz Día de los Padres!", idea: "los padres que trabajan por su familia y su negocio" },
    { id: "restauracion", fecha: f(y, 8, 16), nombre: "Día de la Restauración", saludo: "¡Feliz Día de la Restauración!", idea: "orgullo y libertad dominicana" },
    { id: "constitucion", fecha: f(y, 11, 6), nombre: "Día de la Constitución", saludo: "¡Feliz Día de la Constitución!", idea: "las reglas claras que nos hacen crecer como país" },
    { id: "nochebuena", fecha: f(y, 12, 24), nombre: "Nochebuena", saludo: "¡Feliz Nochebuena!", idea: "compartir en familia y agradecer el año" },
    { id: "navidad", fecha: f(y, 12, 25), nombre: "Navidad", saludo: "¡Feliz Navidad!", idea: "gracias a clientes y amigos por el año" },
    { id: "fin-de-ano", fecha: f(y, 12, 31), nombre: "Fin de Año", saludo: "¡Gracias por este año!", idea: "cerrar el año con gratitud y ganas para el próximo" },
  ];
}

/** Las fechas especiales entre dos días (YYYY-MM-DD, inclusive). */
export function festivosEntre(desde: string, hasta: string): Festivo[] {
  const y1 = +desde.slice(0, 4), y2 = +hasta.slice(0, 4);
  const lista: Festivo[] = [];
  for (let y = y1; y <= y2; y++) lista.push(...festivosDelAno(y));
  return lista.filter((x) => x.fecha >= desde && x.fecha <= hasta).sort((a, b) => a.fecha.localeCompare(b.fecha));
}
export const festivo = (fecha: string) => festivosEntre(fecha, fecha)[0];
