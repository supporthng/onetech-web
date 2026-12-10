-- Preparación para entorno de pruebas. No ejecutar antes de desplegar el publicador compatible.
begin;
alter table public.mk_publicaciones add column if not exists reintentos integer not null default 0;
alter table public.mk_publicaciones add column if not exists reintentar_al timestamptz;
alter table public.mk_publicaciones add column if not exists carrusel text[];
alter table public.mk_publicaciones drop constraint if exists mk_publicaciones_formato_check;
alter table public.mk_publicaciones drop constraint if exists mk_carrusel_valido;
alter table public.mk_publicaciones add constraint mk_publicaciones_formato_check check (formato in ('feed','historia','reel','carrusel'));
alter table public.mk_publicaciones add constraint mk_carrusel_valido check (formato <> 'carrusel' or (carrusel is not null and cardinality(carrusel) between 3 and 6 and array_position(carrusel,null) is null));
create or replace function public.mk_piloto_guardar(p_secreto text,p_negocio uuid,p_semana date,p_filas jsonb)
returns integer language plpgsql security definer set search_path to '' as $$
declare n int;
begin
 if privado.mk_secreto_ok(p_secreto) is not true then raise exception 'No autorizado' using errcode='42501'; end if;
 insert into public.mk_publicaciones(id,negocio_id,fecha,redes,formato,tema,texto,prompt_imagen,estado,imagen,imagenes,festivo,carrusel)
 select r.id,p_negocio,r.fecha,r.redes,r.formato,r.tema,r.texto,coalesce(r.prompt_imagen,''),r.estado,r.imagen,array[r.imagen],r.festivo,r.carrusel
 from jsonb_to_recordset(p_filas) as r(id uuid,fecha timestamptz,redes text[],formato text,tema text,texto text,prompt_imagen text,estado text,imagen text,festivo text,carrusel text[])
 where r.estado in ('borrador','aprobada') and r.formato in ('feed','historia','reel','carrusel');
 get diagnostics n=row_count;
 update public.mk_negocios set piloto_ultimo=p_semana where id=p_negocio;
 return n;
end $$;
-- Nueva RPC: conserva la anterior para clientes existentes.
create or replace function public.mk_tomar_v2(p_secreto text,p_id uuid default null)
returns table(id uuid,negocio_id uuid,redes text[],texto text,imagen text,formato text,page_id text,ig_id text,page_token text,carrusel text[],resultado jsonb)
language plpgsql security definer set search_path to '' as $$
begin
 if privado.mk_secreto_ok(p_secreto) is not true then raise exception 'No autorizado' using errcode='42501'; end if;
 return query
 with t as (
 update public.mk_publicaciones p set estado='publicando',actualizado=now()
 where p.id in (select x.id from public.mk_publicaciones x
 where (x.reintentar_al is null or x.reintentar_al<=now()) and ((p_id is null and x.estado='aprobada' and x.fecha<=now()) or (p_id is not null and x.id=p_id and x.estado in ('borrador','aprobada')))
 order by x.fecha limit 10 for update skip locked)
 returning p.*)
 select t.id,t.negocio_id,t.redes,t.texto,t.imagen,t.formato,c.page_id,c.ig_id,k.page_token,t.carrusel,t.resultado
 from t left join public.mk_conexiones c on c.negocio_id=t.negocio_id left join privado.mk_llaves k on k.negocio_id=t.negocio_id;
end $$;
revoke all on function public.mk_tomar_v2(text,uuid) from public;
grant execute on function public.mk_tomar_v2(text,uuid) to anon,authenticated;
create or replace function public.mk_resultado(p_secreto text,p_id uuid,p_ok boolean,p_resultado jsonb,p_error text)
returns void language plpgsql security definer set search_path to '' as $$
begin
 if privado.mk_secreto_ok(p_secreto) is not true then raise exception 'No autorizado' using errcode='42501'; end if;
 update public.mk_publicaciones set estado=case when p_ok then 'publicada' else 'error' end,
 resultado=coalesce(resultado,'{}'::jsonb)||coalesce(p_resultado,'{}'::jsonb),reintentar_al=null,error=p_error,actualizado=now() where id=p_id;
end $$;
-- El publicador antiguo no debe reclamar carruseles ni resultados inciertos.
create or replace function public.mk_tomar(p_secreto text,p_id uuid default null)
returns table(id uuid,negocio_id uuid,redes text[],texto text,imagen text,formato text,page_id text,ig_id text,page_token text)
language plpgsql security definer set search_path to '' as $$
begin
 if privado.mk_secreto_ok(p_secreto) is not true then raise exception 'No autorizado' using errcode='42501'; end if;
 return query
 with t as (
 update public.mk_publicaciones p set estado='publicando',actualizado=now()
 where p.id in (select x.id from public.mk_publicaciones x
 where x.reintentar_al is null and x.formato <> 'carrusel' and coalesce(x.resultado,'{}'::jsonb)='{}'::jsonb
 and ((p_id is null and x.estado='aprobada' and x.fecha<=now()) or (p_id is not null and x.id=p_id and x.estado in ('borrador','aprobada')))
 order by x.fecha limit 10 for update skip locked)
 returning p.*)
 select t.id,t.negocio_id,t.redes,t.texto,t.imagen,t.formato,c.page_id,c.ig_id,k.page_token
 from t left join public.mk_conexiones c on c.negocio_id=t.negocio_id left join privado.mk_llaves k on k.negocio_id=t.negocio_id;
end $$;
-- Punto de control durable: no libera la tarea ni permite reintentos.
create or replace function public.mk_checkpoint(p_secreto text,p_id uuid,p_red text,p_meta_id text)
returns void language plpgsql security definer set search_path to '' as $$
begin
 if privado.mk_secreto_ok(p_secreto) is not true then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_red is null or p_red not in ('facebook','instagram') or coalesce(btrim(p_meta_id),'')='' then raise exception 'Resultado inválido'; end if;
 update public.mk_publicaciones set resultado=coalesce(resultado,'{}'::jsonb)||jsonb_build_object(p_red,p_meta_id),actualizado=now()
 where id=p_id and estado='publicando' and p_red=any(redes)
 and (resultado->>p_red is null or resultado->>p_red=p_meta_id);
 if not found then raise exception 'Tarea o resultado incompatible'; end if;
end $$;
revoke all on function public.mk_checkpoint(text,uuid,text,text) from public;
grant execute on function public.mk_checkpoint(text,uuid,text,text) to anon,authenticated;
create or replace function public.mk_programar_reintento(p_secreto text,p_id uuid,p_resultado jsonb,p_error text)
returns boolean language plpgsql security definer set search_path to '' as $$
begin
 if privado.mk_secreto_ok(p_secreto) is not true then raise exception 'No autorizado' using errcode='42501'; end if;
 update public.mk_publicaciones p set
 reintentar_al=now()+case p.reintentos when 0 then interval '10 minutes' when 1 then interval '30 minutes' else interval '60 minutes' end,
 reintentos=p.reintentos+1,estado='aprobada',
 resultado=coalesce(p.resultado,'{}'::jsonb)||coalesce(p_resultado,'{}'::jsonb),error=p_error,actualizado=now()
 where p.id=p_id and p.estado='publicando' and p.reintentos<3;
 return found;
end $$;
revoke all on function public.mk_programar_reintento(text,uuid,jsonb,text) from public;
grant execute on function public.mk_programar_reintento(text,uuid,jsonb,text) to anon,authenticated;
commit;
