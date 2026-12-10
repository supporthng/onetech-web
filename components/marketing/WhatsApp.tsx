"use client";
import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sesion";

type Numero = { id: string; nombre: string; telefono: string; phone_number_id: string; waba_id: string; predeterminado: boolean; activo: boolean };
type Plantilla = { nombre: string; idioma: string; categoria: string; encabezado: string | null; cuerpo: string; variables: number };
type Cupo = { limite: number; usados: number; quedan: number; precio: number; token: boolean };
type Resumen = { id: string; nombre: string; plantilla: string; estado: string; creado: string; numero: string; total: number; enviado: number; entregado: number; leido: number; fallido: number; respondio: number };

async function api<T>(cuerpo: object): Promise<T> {
  const { data } = await sb().auth.getSession();
  const r = await fetch("/api/marketing/whatsapp", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify(cuerpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? `Error ${r.status}`);
  return d as T;
}
const telefono = (v: string) => { const d = v.replace(/\D/g, ""); if (/^(809|829|849)\d{7}$/.test(d)) return `1${d}`; return /^\d{11,15}$/.test(d) ? d : null; };
const bonito = (t: string) => t.length === 11 && t.startsWith("1") ? `${t.slice(1, 4)}-${t.slice(4, 7)}-${t.slice(7)}` : `+${t}`;
const dinero = (n: number) => `US$${n.toFixed(2)}`;

/** Campañas oficiales de WhatsApp: números, contactos con permiso, envío de plantillas aprobadas y resultados. */
export function WhatsApp({ negocio, limiteInicial }: { negocio: string; limiteInicial?: number }) {
  const [numeros, setNumeros] = useState<Numero[]>([]);
  const [cupo, setCupo] = useState<Cupo | null>(null);
  const [contactos, setContactos] = useState({ total: 0, bajas: 0, etiquetas: [] as string[] });
  const [campanas, setCampanas] = useState<Resumen[]>([]);
  const [aviso, setAviso] = useState("");

  const cargar = useCallback(async () => {
    const [n, c, b, k] = await Promise.all([
      sb().from("mk_wa_numeros").select("*").eq("negocio_id", negocio).order("creado"),
      sb().from("mk_wa_contactos").select("etiqueta, baja_en").eq("negocio_id", negocio).limit(10000),
      sb().from("mk_wa_campanas").select("id, nombre, plantilla, estado, creado, mk_wa_numeros(telefono), mk_wa_envios(estado, respondio)").eq("negocio_id", negocio).order("creado", { ascending: false }).limit(30),
      api<Cupo>({ accion: "cupo", negocio }).catch(() => null),
    ]);
    setNumeros((n.data ?? []) as Numero[]);
    const filas = (c.data ?? []) as { etiqueta: string | null; baja_en: string | null }[];
    setContactos({ total: filas.length, bajas: filas.filter((x) => x.baja_en).length, etiquetas: [...new Set(filas.map((x) => x.etiqueta).filter(Boolean) as string[])].sort() });
    setCampanas(((b.data ?? []) as unknown as { id: string; nombre: string; plantilla: string; estado: string; creado: string; mk_wa_numeros: { telefono: string } | null; mk_wa_envios: { estado: string; respondio: boolean }[] }[]).map((x) => {
      const e = x.mk_wa_envios ?? [];
      const n = (s: string[]) => e.filter((y) => s.includes(y.estado)).length;
      return { id: x.id, nombre: x.nombre, plantilla: x.plantilla, estado: x.estado, creado: x.creado, numero: x.mk_wa_numeros ? bonito(x.mk_wa_numeros.telefono) : "",
        total: e.length, enviado: n(["enviado", "entregado", "leido"]), entregado: n(["entregado", "leido"]), leido: n(["leido"]), fallido: n(["fallido"]), respondio: e.filter((y) => y.respondio).length };
    }));
    setCupo(k);
  }, [negocio]);
  useEffect(() => { cargar(); }, [cargar]);

  return (
    <div className="tarjeta" style={{ padding: 24, gap: 18 }}>
      <div>
        <b style={{ fontSize: 18 }}>WhatsApp · Campañas oficiales</b>
        <p className="suave" style={{ margin: "4px 0 0", fontSize: 14 }}>
          Envía plantillas de marketing aprobadas por Meta a contactos que aceptaron recibir mensajes. Cada mensaje entregado en RD cuesta unos {dinero(cupo?.precio ?? 0.0851)}.
          Quien toque «No recibir más» queda fuera para siempre, y si alguien contesta, Valeria le responde.
        </p>
      </div>
      {cupo && !cupo.token && <p className="aviso-mk" style={{ margin: 0 }}>Falta conectar la API: agrega en Vercel la variable <b>WHATSAPP_TOKEN</b> (token permanente de un usuario del sistema de Meta con los permisos whatsapp_business_messaging y whatsapp_business_management) y vuelve a publicar.</p>}
      {aviso && <p role="status" className="aviso-mk" style={{ margin: 0 }}>{aviso} <button className="enlace" onClick={() => setAviso("")}>Cerrar</button></p>}
      <Numeros negocio={negocio} numeros={numeros} listo={cargar} aviso={setAviso} />
      <Contactos negocio={negocio} datos={contactos} listo={cargar} aviso={setAviso} />
      {numeros.some((n) => n.activo) && <NuevaCampana negocio={negocio} numeros={numeros.filter((n) => n.activo)} etiquetas={contactos.etiquetas} disponibles={contactos.total - contactos.bajas} cupo={cupo} listo={cargar} aviso={setAviso} />}
      <Historial campanas={campanas} listo={cargar} aviso={setAviso} />
      <FrenoWhatsApp negocio={negocio} cupo={cupo} inicial={limiteInicial ?? cupo?.limite ?? 300} listo={cargar} />
    </div>
  );
}

function Numeros({ negocio, numeros, listo, aviso }: { negocio: string; numeros: Numero[]; listo: () => void; aviso: (t: string) => void }) {
  type Opcion = { id: string; telefono: string; nombre: string; calidad: string | null; estado: string | null; nombreAprobado: string | null };
  const [waba, setWaba] = useState(""), [opciones, setOpciones] = useState<Opcion[] | null>(null), [pin, setPin] = useState("");
  const agregar = async (o: { id: string; telefono: string; nombre: string }) => {
    const { error } = await sb().from("mk_wa_numeros").insert({ negocio_id: negocio, nombre: o.nombre, telefono: o.telefono, phone_number_id: o.id, waba_id: waba.trim(), predeterminado: numeros.length === 0 });
    if (error) { aviso(error.message); return; }
    // Sin esta suscripción Meta no manda los avisos de mensajes ni de entregados y leídos.
    const sus = await api({ accion: "suscribir", waba: waba.trim() }).then(() => "", (e) => ` Ojo: no se pudo suscribir la app a la cuenta (${(e as Error).message}).`);
    aviso(`Número ${bonito(o.telefono)} agregado.${sus}`); setOpciones(null); listo();
  };
  const cambiar = async (n: Numero, c: Partial<Numero>) => {
    if (c.predeterminado) await sb().from("mk_wa_numeros").update({ predeterminado: false }).eq("negocio_id", negocio);
    await sb().from("mk_wa_numeros").update(c).eq("id", n.id); listo();
  };
  return (
    <section style={{ display: "grid", gap: 10 }}>
      <b>Números</b>
      {numeros.length === 0 && <p className="suave" style={{ margin: 0, fontSize: 14 }}>Todavía no hay números. Cuando el número esté en la API de WhatsApp (Meta Business › Cuentas de WhatsApp), pega aquí el identificador de la cuenta de WhatsApp Business (WABA ID) para elegirlo.</p>}
      {numeros.map((n) => (
        <div key={n.id} className="fila-edit" style={{ alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ flex: "1 1 200px" }}><b>{bonito(n.telefono)}</b> · {n.nombre}{n.predeterminado ? " · predeterminado" : ""}{n.activo ? "" : " · desactivado"}</span>
          {!n.predeterminado && n.activo && <button className="btn" onClick={() => cambiar(n, { predeterminado: true })}>Usar por defecto</button>}
          <button className="btn" onClick={() => cambiar(n, { activo: !n.activo })}>{n.activo ? "Desactivar" : "Activar"}</button>
          <button className="btn" title="Que Meta avise a Valeria de cada mensaje que llega a este número" onClick={async () => {
            try { await api({ accion: "suscribir", waba: n.waba_id }); aviso(`Avisos activados: Valeria recibirá los mensajes de ${bonito(n.telefono)}.`); }
            catch (e) { aviso(`No se pudieron activar los avisos: ${(e as Error).message}`); }
          }}>🔔 Activar avisos</button>
        </div>
      ))}
      <div className="fila-edit">
        <input aria-label="WABA ID" placeholder="WABA ID (identificador de la cuenta de WhatsApp Business)" value={waba} onChange={(e) => setWaba(e.target.value.replace(/\D/g, ""))} />
        <button className="btn btn-azul" disabled={waba.length < 8} onClick={async () => {
          try { setOpciones((await api<{ numeros: Opcion[] }>({ accion: "numeros", waba })).numeros); }
          catch (e) { aviso((e as Error).message); }
        }}>Buscar números</button>
      </div>
      {opciones && (opciones.length ? opciones.map((o) => (
        <div key={o.id} className="fila-edit" style={{ alignItems: "center" }}>
          <span style={{ flex: "1 1 220px" }}>{bonito(o.telefono)} · {o.nombre}{o.calidad ? ` · calidad ${o.calidad}` : ""}{o.estado ? ` · ${o.estado === "CONNECTED" ? "activo en la API" : `estado ${o.estado}`}` : ""}{o.nombreAprobado && o.nombreAprobado !== "APPROVED" ? ` · nombre ${o.nombreAprobado}` : ""}</span>
          {o.estado && o.estado !== "CONNECTED" && <>
            <input aria-label="PIN" inputMode="numeric" maxLength={6} placeholder="PIN de 6 dígitos" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} style={{ width: 150 }} />
            <button className="btn" disabled={pin.length !== 6} onClick={async () => {
              try { await api({ accion: "registrar", numero: o.id, pin }); aviso(`Número ${bonito(o.telefono)} activado en la API. Guarda ese PIN: Meta lo pide si lo vuelves a registrar.`); setPin(""); setOpciones((await api<{ numeros: Opcion[] }>({ accion: "numeros", waba })).numeros); }
              catch (e) { aviso((e as Error).message); }
            }}>Activar en la API</button>
          </>}
          {numeros.some((n) => n.phone_number_id === o.id) ? <span className="suave">Ya agregado</span> : <button className="btn btn-azul" onClick={() => agregar(o)}>Agregar</button>}
        </div>
      )) : <p className="suave" style={{ margin: 0 }}>Esa cuenta no tiene números registrados en la API.</p>)}
    </section>
  );
}

function Contactos({ negocio, datos, listo, aviso }: { negocio: string; datos: { total: number; bajas: number; etiquetas: string[] }; listo: () => void; aviso: (t: string) => void }) {
  const [texto, setTexto] = useState(""), [etiqueta, setEtiqueta] = useState(""), [permiso, setPermiso] = useState(false);
  const lineas = texto.split("\n").map((l) => l.trim()).filter(Boolean);
  const validas = lineas.map((l) => { const [t, ...resto] = l.split(/[,;\t]/); return { telefono: telefono(t ?? ""), nombre: resto.join(" ").trim() || null }; }).filter((x) => x.telefono);
  const importar = async () => {
    // Quien se dio de baja no vuelve a entrar: los existentes no se tocan.
    const filas = validas.map((x) => ({ negocio_id: negocio, telefono: x.telefono!, nombre: x.nombre, etiqueta: etiqueta.trim() || null, origen: "importado" }));
    const { error } = await sb().from("mk_wa_contactos").upsert(filas, { onConflict: "negocio_id,telefono", ignoreDuplicates: true });
    aviso(error ? error.message : `${filas.length} contactos revisados; los que ya estaban no cambiaron.`); setTexto(""); setPermiso(false); listo();
  };
  return (
    <section style={{ display: "grid", gap: 10 }}>
      <b>Contactos con permiso</b>
      <span className="suave" style={{ fontSize: 14 }}>{datos.total} contactos · {datos.total - datos.bajas} pueden recibir · {datos.bajas} pidieron no recibir más{datos.etiquetas.length ? ` · grupos: ${datos.etiquetas.join(", ")}` : ""}</span>
      <label className="campo-form">Agregar contactos: uno por línea, «teléfono, nombre» (los de 809, 829 y 849 se completan solos)
        <textarea rows={4} value={texto} placeholder={"8095550101, María Pérez\n8295550102, Colmado El Buen Precio"} onChange={(e) => setTexto(e.target.value)} />
      </label>
      {lineas.length > 0 && <small className="suave">{validas.length} de {lineas.length} líneas tienen un teléfono válido.</small>}
      <div className="fila-edit" style={{ flexWrap: "wrap", gap: 10 }}>
        <input aria-label="Grupo" placeholder="Grupo (opcional), p. ej. clientes-factpos" value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} style={{ flex: "1 1 220px" }} />
        <label style={{ display: "flex", gap: 8, alignItems: "center", flex: "2 1 320px", fontSize: 14 }}>
          <input type="checkbox" checked={permiso} onChange={(e) => setPermiso(e.target.checked)} />
          Confirmo que estas personas aceptaron recibir mensajes de Onetech por WhatsApp.
        </label>
        <button className="btn btn-azul" disabled={!validas.length || !permiso} onClick={importar}>Agregar {validas.length || ""}</button>
      </div>
    </section>
  );
}

function NuevaCampana({ negocio, numeros, etiquetas, disponibles, cupo, listo, aviso }: { negocio: string; numeros: Numero[]; etiquetas: string[]; disponibles: number; cupo: Cupo | null; listo: () => void; aviso: (t: string) => void }) {
  const [numero, setNumero] = useState(numeros.find((n) => n.predeterminado)?.id ?? numeros[0].id);
  const [lista, setLista] = useState<Plantilla[] | null>(null), [plantilla, setPlantilla] = useState("");
  const [nombre, setNombre] = useState(""), [imagen, setImagen] = useState(""), [etiqueta, setEtiqueta] = useState(""), [ocupado, setOcupado] = useState(false);
  const elegido = numeros.find((n) => n.id === numero)!;
  useEffect(() => {
    setLista(null); setPlantilla("");
    api<{ plantillas: Plantilla[] }>({ accion: "plantillas", waba: elegido.waba_id }).then((r) => setLista(r.plantillas), (e) => { setLista([]); aviso((e as Error).message); });
  }, [elegido.waba_id, aviso]);
  const p = lista?.find((x) => `${x.nombre}|${x.idioma}` === plantilla);
  const destinatarios = Math.min(disponibles, cupo?.quedan ?? disponibles);
  const enviar = async () => {
    if (!p) return;
    if (!confirm(`¿Enviar «${p.nombre}» desde ${bonito(elegido.telefono)} a hasta ${destinatarios} contactos${etiqueta ? ` del grupo ${etiqueta}` : ""}? Costo estimado: ${dinero(destinatarios * (cupo?.precio ?? 0.0851))}.`)) return;
    setOcupado(true);
    const { data, error } = await sb().from("mk_wa_campanas").insert({ negocio_id: negocio, numero_id: numero, nombre: nombre.trim() || p.nombre, plantilla: p.nombre, idioma: p.idioma, imagen: imagen.trim() || null, etiqueta: etiqueta || null }).select("id").single();
    if (error) { aviso(error.message); setOcupado(false); return; }
    try {
      const r = await api<{ enviados: number; fallidos: number; quedan: number }>({ accion: "enviar", campana: data.id });
      aviso(`Enviados ${r.enviados}${r.fallidos ? `, fallaron ${r.fallidos}` : ""}.${r.quedan ? ` Faltan ${r.quedan}: toca «Continuar» en el historial.` : ""}`);
    } catch (e) { aviso((e as Error).message); }
    setOcupado(false); listo();
  };
  return (
    <section style={{ display: "grid", gap: 10 }}>
      <b>Nueva campaña</b>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
        <label className="campo-form" style={{ flex: "1 1 200px" }}>Sale desde
          <select value={numero} onChange={(e) => setNumero(e.target.value)}>{numeros.map((n) => <option key={n.id} value={n.id}>{bonito(n.telefono)} · {n.nombre}</option>)}</select>
        </label>
        <label className="campo-form" style={{ flex: "1 1 240px" }}>Plantilla aprobada
          <select value={plantilla} onChange={(e) => setPlantilla(e.target.value)} disabled={!lista?.length}>
            <option value="">{lista === null ? "Cargando…" : lista.length ? "Elige una" : "No hay plantillas aprobadas"}</option>
            {lista?.map((x) => <option key={`${x.nombre}|${x.idioma}`} value={`${x.nombre}|${x.idioma}`}>{x.nombre} ({x.idioma}, {x.categoria.toLowerCase()})</option>)}
          </select>
        </label>
        <label className="campo-form" style={{ flex: "1 1 200px" }}>A quién
          <select value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)}>
            <option value="">Todos los contactos con permiso</option>
            {etiquetas.map((t) => <option key={t} value={t}>Grupo: {t}</option>)}
          </select>
        </label>
      </div>
      {p && <blockquote className="suave" style={{ margin: 0, padding: "10px 14px", borderLeft: "4px solid #25D366", whiteSpace: "pre-wrap", fontSize: 14 }}>{p.cuerpo.replace("{{1}}", "María")}</blockquote>}
      {p?.encabezado === "IMAGE" && <label className="campo-form">Imagen del encabezado (dirección pública; puedes copiarla de la Biblioteca)
        <input value={imagen} placeholder="https://…" onChange={(e) => setImagen(e.target.value)} />
      </label>}
      <label className="campo-form">Nombre de la campaña (para el historial)
        <input value={nombre} placeholder={p?.nombre ?? "Ej.: FactPOS e-CF diciembre"} onChange={(e) => setNombre(e.target.value)} />
      </label>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button className="btn btn-azul" disabled={!p || ocupado || !destinatarios || (p.encabezado === "IMAGE" && !/^https:\/\//.test(imagen))} onClick={enviar}>{ocupado ? "Enviando…" : "Enviar campaña"}</button>
        <span className="suave" style={{ fontSize: 14 }}>Hasta {destinatarios} contactos · costo estimado {dinero(destinatarios * (cupo?.precio ?? 0.0851))}{cupo ? ` · quedan ${cupo.quedan} de ${cupo.limite} este mes` : ""}</span>
      </div>
    </section>
  );
}

function Historial({ campanas, listo, aviso }: { campanas: Resumen[]; listo: () => void; aviso: (t: string) => void }) {
  if (!campanas.length) return null;
  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)} %` : "—");
  return (
    <section style={{ display: "grid", gap: 8 }}>
      <b>Campañas enviadas</b>
      {campanas.map((c) => (
        <div key={c.id} className="tarjeta" style={{ padding: 12, gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <span><b>{c.nombre}</b> · {c.plantilla} · desde {c.numero}</span>
            <span className="suave">{new Date(c.creado).toLocaleDateString("es-DO", { day: "numeric", month: "short", timeZone: "America/Santo_Domingo" })} · {c.estado}</span>
          </div>
          <span className="suave" style={{ fontSize: 14 }}>Enviados {c.enviado} · entregados {c.entregado} · leídos {c.leido} ({pct(c.leido, c.entregado)}) · respondieron {c.respondio} ({pct(c.respondio, c.entregado)}){c.fallido ? ` · fallaron ${c.fallido}` : ""}</span>
          {c.estado === "enviando" && <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-azul" onClick={async () => { try { const r = await api<{ enviados: number; quedan: number }>({ accion: "enviar", campana: c.id }); aviso(`Enviados ${r.enviados} más.${r.quedan ? ` Faltan ${r.quedan}.` : " Terminada."}`); } catch (e) { aviso((e as Error).message); } listo(); }}>Continuar</button>
            <button className="btn" onClick={async () => { await sb().from("mk_wa_campanas").update({ estado: "detenida" }).eq("id", c.id); listo(); }}>Detener</button>
          </div>}
        </div>
      ))}
    </section>
  );
}

function FrenoWhatsApp({ negocio, cupo, inicial, listo }: { negocio: string; cupo: Cupo | null; inicial: number; listo: () => void }) {
  const [limite, setLimite] = useState(inicial);
  useEffect(() => { setLimite(inicial); }, [inicial]);
  return (
    <label className="campo-form">Freno: máximo de mensajes de WhatsApp por mes
      <input type="number" min={0} max={100000} value={limite} onChange={(e) => setLimite(Math.max(0, Math.min(100000, +e.target.value || 0)))}
        onBlur={async () => { await sb().from("mk_negocios").update({ wa_mensajes_mes: limite }).eq("id", negocio); listo(); }} />
      <small className="suave">{cupo ? `Este mes van ${cupo.usados} de ${cupo.limite} (unos ${dinero(cupo.usados * cupo.precio)}). ` : ""}Al llegar al máximo, las campañas se detienen hasta el mes siguiente. Tope de gasto con este máximo: {dinero(limite * (cupo?.precio ?? 0.0851))} al mes.</small>
    </label>
  );
}
