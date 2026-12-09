-- La tarea «marketing-publicar» solo llamaba al cron cuando había una publicación aprobada cuya hora llegó.
-- Ahora también lo llama cuando hay reintentos pendientes o cuando falta la revisión diaria de la conexión con Meta.
select cron.alter_job(
  (select jobid from cron.job where jobname = 'marketing-publicar'),
  command := $cmd$
  select net.http_post(url := 'https://www.onetechrd.com/api/marketing/cron', body := '{}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 55000)
  where exists (select 1 from public.mk_publicaciones where estado = 'aprobada' and fecha <= now())
     or exists (select 1 from public.mk_publicaciones where estado = 'error' and intentos between 1 and 2 and fecha > now() - interval '24 hours'
                  and actualizado < now() - intentos * interval '15 minutes')
     or exists (select 1 from public.mk_conexiones c where c.page_id is not null and not exists (
                  select 1 from public.mk_enviados e
                  where e.huella = 'conexion:' || c.negocio_id || ':' || to_char(now() at time zone 'America/Santo_Domingo', 'YYYY-MM-DD')));
  $cmd$);
