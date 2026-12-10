-- Promociones con objetivo «Mensajes por WhatsApp»: el anuncio abre un chat con el número de Onetech (lo atiende Valeria).
alter table public.mk_promociones drop constraint if exists mk_promociones_objetivo_check;
alter table public.mk_promociones add constraint mk_promociones_objetivo_check check (objetivo in ('alcance', 'interaccion', 'whatsapp'));
-- Conversaciones iniciadas desde el anuncio, para ver el costo por chat.
alter table public.mk_promociones add column if not exists conversaciones integer not null default 0;
