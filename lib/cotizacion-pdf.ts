/**
 * Genera el PDF de una cotización a partir de su hoja imprimible (la misma de «Imprimir / PDF»):
 * la carga en un marco oculto, la fotografía y la reparte en páginas tamaño carta.
 */
export async function pdfCotizacion(id: string, clave: string, numero: number): Promise<File> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
  const marco = document.createElement("iframe");
  marco.style.cssText = "position:fixed;left:-10000px;top:0;width:900px;height:1200px;border:0;";
  marco.src = `/tienda/cotizacion/imprimir?id=${encodeURIComponent(id)}&clave=${encodeURIComponent(clave)}`;
  document.body.appendChild(marco);
  try {
    const hoja = await new Promise<HTMLElement>((ok, mal) => {
      const hasta = Date.now() + 20000;
      const mirar = () => {
        const h = marco.contentDocument?.querySelector<HTMLElement>(".hoja");
        if (h) return ok(h);
        if (Date.now() > hasta) return mal(new Error("No se pudo preparar el PDF de la cotización."));
        setTimeout(mirar, 200);
      };
      mirar();
    });
    await marco.contentDocument?.fonts?.ready;
    await Promise.all([...hoja.querySelectorAll("img")].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
    hoja.style.boxShadow = "none";
    const lienzo = await html2canvas(hoja, { scale: 2, backgroundColor: "#fbfaf7", useCORS: true });
    const pdf = new jsPDF({ unit: "pt", format: "letter" });
    const ancho = pdf.internal.pageSize.getWidth(), alto = pdf.internal.pageSize.getHeight();
    const altoPagina = Math.floor((lienzo.width * alto) / ancho); // píxeles del lienzo por página
    for (let y = 0, n = 0; y < lienzo.height - 4; y += altoPagina, n++) {
      const trozo = document.createElement("canvas");
      trozo.width = lienzo.width; trozo.height = Math.min(altoPagina, lienzo.height - y);
      const ctx = trozo.getContext("2d")!;
      ctx.fillStyle = "#fbfaf7"; ctx.fillRect(0, 0, trozo.width, trozo.height);
      ctx.drawImage(lienzo, 0, y, trozo.width, trozo.height, 0, 0, trozo.width, trozo.height);
      if (n) pdf.addPage();
      pdf.addImage(trozo.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, ancho, (trozo.height * ancho) / trozo.width);
    }
    return new File([pdf.output("blob")], `Cotizacion-Onetech-${numero}.pdf`, { type: "application/pdf" });
  } finally {
    marco.remove();
  }
}

/** Descarga un archivo en el equipo. */
export function descargar(archivo: File) {
  const url = URL.createObjectURL(archivo);
  const a = Object.assign(document.createElement("a"), { href: url, download: archivo.name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
