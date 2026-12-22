/** Escenas que la IA debe dibujar bien según el producto (fotos y videos). */
export const PREZCIO = /prezcio|verificador|lector(es)? de precio|consulta(r)? (el )?precio/i;
export const LECTOR = "The price checker is a compact 5 to 7 inch touchscreen with a built-in barcode scanner, mounted at eye level on a blue branded panel fixed to a supermarket pillar (column), next to the shelves; a shopper holds a product under the scanner and the screen shows the product and its price in RD$. Not a large freestanding kiosk.";
export const FACTPOS = /factpos|punto de venta|caja|factura|e-cf/i;
export const CAJA = "Main subject, in the foreground and in sharp focus: a modern point-of-sale (POS) terminal on the checkout counter, a 15-inch touchscreen monitor on a stand, its screen angled away from the camera or softly out of focus so no interface, text or numbers are readable, a small customer-facing display, a cash drawer underneath, a barcode scanner and a receipt printer; the cashier is using the touchscreen. Setting: a modern, well-lit Dominican supermarket checkout lane, a tidy minimarket or a liquor store with organized wine and rum shelves. Equipment without brand names or logos. Not a small corner colmado, not a tablet or phone as the register.";

/** Cómo se ven las personas en las fotos con IA: dominicanos de verdad, de todos los tonos que hay en el país, y gente joven
 *  (lo pidió el dueño). Cada foto toma una mezcla distinta según la publicación, para que el feed se vea variado.
 *  Va al final del prompt para que pese más que lo que diga la escena (edades o rasgos). */
const MEZCLAS = [
  "the main person is a light-skinned (white) Dominican with straight or wavy hair",
  "the main person is a Dominican with tan olive skin (indio) and wavy dark hair",
  "the main person is a mixed-race Dominican with caramel skin and curly hair",
  "the main person is a dark-skinned Afro-Dominican with coily hair or a fade",
  "a mixed group: one light-skinned, one tan and one dark-skinned Dominican",
];
export function personasRd(semilla: string) {
  let h = 0; for (const c of semilla) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `PEOPLE: real people from the Dominican Republic, which is a mixed country: skin tones from white to tan to brown to black, all common; ${MEZCLAS[h % MEZCLAS.length]}. Mostly young adults between 22 and 40 years old; at most one older person, only if the scene requires it. Look like everyday people in Santo Domingo or Santiago, not generic stock models.`;
}

/** Foto comercial pero creíble (lo pidió el dueño: ni de banco de imágenes ni triste). Negocio limpio y bien puesto,
 *  buena luz y gente con buena energía, sin pose de modelo ni luz de cine. */
export const NATURAL = "STYLE: professional commercial photo for a business ad, but believable and natural. A clean, bright, well-organized and attractive modern Dominican business, nicely stocked shelves, good even lighting (bright daylight or clean store lights), fresh and vivid but true colors. People look well-groomed, confident and in a good mood, with genuine relaxed smiles, busy with their task, not posing for the camera. If the scene shows a problem, show it lightly (mild doubt or a busy moment), never sad, stressed, dirty, run-down or tragic. No peeling walls, no dim or gloomy light, no dramatic cinematic grading, no heavy bokeh, no plastic skin.";

/** Negocios donde trabaja FactPOS: cada foto toma uno según la publicación, para no mostrar siempre colmados (lo pidió el dueño). */
const NEGOCIOS_POS = [
  "a small Dominican minimarket with snacks, drinks and cleaning products",
  "a Dominican liquor store (licorería) with shelves of rum, beer boxes and a cooler",
  "a Dominican hardware store (ferretería) with tools, paint cans, screws and pipes",
  "a Dominican clothing and shoe store with racks of clothes and shoe boxes",
  "a Dominican neighborhood pharmacy with medicine shelves behind the counter",
  "a Dominican car wash and auto detailing shop with a car being cleaned in the bay",
  "a casual Dominican restaurant or bar with tables and a cashier counter",
  "a Dominican mechanic workshop (taller) with a car on a lift and auto parts on shelves",
  "a small Dominican colmado with products on wooden shelves",
];
/** Empresas de servicios de FactServi. */
const NEGOCIOS_SERVI = [
  "a Dominican pest control technician in uniform treating a house or a business",
  "a Dominican cleaning company crew cleaning an office",
  "a Dominican pool maintenance technician cleaning a pool at a house",
  "a Dominican air conditioning technician installing or repairing a split unit",
  "a Dominican maintenance technician fixing electrical or plumbing work at a business",
];
const semillaN = (s: string) => { let h = 7; for (const c of s) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; };
/** La escena de la foto según el sistema: el tipo de negocio rota entre publicaciones. */
export function escenaNegocio(producto: string | null, semilla: string): string | null {
  const h = semillaN(semilla);
  if (producto === "FactPOS") return `Setting: ${NEGOCIOS_POS[h % NEGOCIOS_POS.length]}. A cashier or the owner at the counter, with a modern point-of-sale computer, receipt printer or barcode scanner when the scene shows the solution; paper notebook and calculator when it shows the problem. Screens angled away, not readable.`;
  if (producto === "FactServi") return `${NEGOCIOS_SERVI[h % NEGOCIOS_SERVI.length]}, using a phone or tablet to check the service order. Never a retail checkout or cash register.`;
  return null;
}
