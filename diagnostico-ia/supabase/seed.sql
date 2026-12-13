-- FICTIONAL DEMO DATA — for a Supabase *demo* project only. Never run against a real client's project.
-- Mirrors public/demo-data.js. After running, add yourself as a member (README, step 4).

insert into public.tenants (id, slug, name)
values ('00000000-0000-4000-8000-000000000001', 'demo', 'Ponte Labs (demo)')
on conflict do nothing;

insert into public.diagnostics (id, tenant_id, share_token, business_name, sector, employees, opening_hours,
  software, software_other, contact_name, contact_phone, contact_email, consent_at, consent_source, hourly_cost, notes)
values
  ('d0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'Barbearia Navalha d''Ouro (fictícia)', 'barbearia', 4, 'Ter–Sáb, 9h–20h', '{AppBarber,Excel,Papel}', '',
   'Rui Exemplo (fictício)', '+351 900 000 001', 'rui@barbearia-ficticia.example', '2026-11-20T10:15:00Z', 'visita', 12,
   'DEMO — dados fictícios.'),
  ('d0000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002',
   'Gabinete Contas Claras (fictício)', 'contabilidade', 6, 'Seg–Sex, 9h–18h', '{Primavera,Excel,Papel}', 'Portal das Finanças',
   'Ana Exemplo (fictícia)', '+351 900 000 002', 'ana@contas-ficticias.example', '2026-11-25T14:30:00Z', 'formulario', 18,
   'DEMO — dados fictícios.')
on conflict do nothing;

delete from public.processes
 where diagnostic_id in ('d0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002');

insert into public.processes (diagnostic_id, position, name, who, times_per_week, minutes_each, channel, pain, error_freq, note)
values
  ('d0000000-0000-4000-8000-000000000001', 0, 'Marcações por WhatsApp e telefone', 'Rui (dono)', 60, 3, 'whatsapp', 5, 2, 'Respondo a mensagens entre cortes e às vezes esqueço-me de confirmar.'),
  ('d0000000-0000-4000-8000-000000000001', 1, 'Confirmar marcações do dia seguinte', 'Rececionista', 5, 25, 'whatsapp', 3, 2, 'Há 3 ou 4 faltas por semana de pessoas que não confirmaram.'),
  ('d0000000-0000-4000-8000-000000000001', 2, 'Faltas e remarcações', 'Rececionista', 10, 5, 'telefone', 4, 1, 'Ligo a quem faltou para remarcar.'),
  ('d0000000-0000-4000-8000-000000000001', 3, 'Fecho de caixa e faturas', 'Rui (dono)', 6, 15, 'software', 3, 1, 'Passo o dia de faturas do AppBarber para o Excel.'),
  ('d0000000-0000-4000-8000-000000000001', 4, 'Controlo de stock de produtos', 'Barbeiro sénior', 1, 45, 'papel', 2, 2, 'Ficamos sem cera e só damos conta quando acaba.'),
  ('d0000000-0000-4000-8000-000000000001', 5, 'Publicações no Instagram', 'Rui (dono)', 3, 30, 'software', 2, 0, ''),
  ('d0000000-0000-4000-8000-000000000001', 6, 'Pedidos de cartões de oferta', 'Rececionista', 2, null, 'whatsapp', 2, 1, 'Não sei quanto tempo demora.'),
  ('d0000000-0000-4000-8000-000000000002', 0, 'Recolha de faturas dos clientes por email', 'Duas técnicas', 40, 6, 'email', 5, 3, 'Os clientes mandam fotos tortas e PDFs de 10 páginas; perdemos documentos todos os meses.'),
  ('d0000000-0000-4000-8000-000000000002', 1, 'Lançamento de documentos no Primavera', 'Duas técnicas', 25, 10, 'software', 4, 2, 'É copiar números de um lado para o outro.'),
  ('d0000000-0000-4000-8000-000000000002', 2, 'Responder a perguntas de clientes por telefone', 'Ana (sócia)', 30, 6, 'telefone', 4, 1, 'São sempre as mesmas perguntas: prazos, IRS, o que falta entregar.'),
  ('d0000000-0000-4000-8000-000000000002', 3, 'Lembretes de prazos fiscais aos clientes', 'Estagiário', 15, 8, 'email', 3, 1, ''),
  ('d0000000-0000-4000-8000-000000000002', 4, 'Ficha de clientes em Excel desatualizada', 'Ana (sócia)', 5, 20, 'software', 3, 2, 'Cada pessoa tem a sua versão do Excel.'),
  ('d0000000-0000-4000-8000-000000000002', 5, 'Passwords partilhadas em post-its', 'Todos', null, null, 'papel', 4, 0, 'Sabemos que é um risco.');
