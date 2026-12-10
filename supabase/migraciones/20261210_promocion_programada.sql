-- Promoción programada: al publicarse la pieza, el cron crea la promoción con estos datos
-- ({ objetivo, zona, diario, dias }); luego guarda { hecha } o { error } en el mismo campo.
alter table public.mk_publicaciones add column if not exists promocion_auto jsonb;
