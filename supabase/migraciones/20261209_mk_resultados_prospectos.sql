-- Lo que Valeria aprende de cada publicación incluye cuántos prospectos trajo (personas que comentaron y entraron
-- como prospecto desde esa publicación), además del alcance, la interacción y los clics a WhatsApp.
create or replace function public.mk_resultados(p_secreto text, p_negocio uuid)
returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('tema', m.tema, 'formato', m.formato, 'fecha', m.fecha, 'clics', m.clics, 'm', coalesce(m.metricas, '{}'::jsonb),
      'fb', m.resultado->>'facebook', 'gancho', m.gancho,
      'prospectos', (select count(*) from public.prospectos p
                      where p.tipo = 'venta' and p.publicacion_red is not null
                        and (p.publicacion_red = m.resultado->>'facebook' or p.publicacion_red = m.resultado->>'instagram'
                             or p.publicacion_red like '%\_' || (m.resultado->>'facebook')))) order by m.fecha desc)
    from public.mk_publicaciones m where m.negocio_id = p_negocio and m.estado = 'publicada' and m.fecha > now() - interval '56 days'), '[]'::jsonb);
end $function$;
revoke execute on function public.mk_resultados(text, uuid) from public;
grant execute on function public.mk_resultados(text, uuid) to anon, authenticated, service_role;
