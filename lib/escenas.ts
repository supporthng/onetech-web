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

/** Que la foto parezca tomada con un celular en un negocio real, no una foto de estudio ni de banco de imágenes (lo pidió el dueño). */
export const NATURAL = "STYLE: candid smartphone photo taken by a coworker, everyday snapshot, not a professional shoot. Ordinary indoor or daylight lighting with fluorescent or window light, no golden hour, no dramatic cinematic light, no bokeh-heavy portrait look. Slight imperfections: a bit of grain, not perfectly centered, real everyday clutter, worn surfaces, ordinary clothes. People busy with their task, not posing, not looking at the camera, no model-like faces, no perfect skin or teeth, no stock photo smiles. Plain natural colors, no filter, no HDR, no heavy retouching.";
