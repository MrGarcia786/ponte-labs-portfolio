// FICTIONAL DEMO DATA — businesses, people, phones and emails are invented.
// Used by demo mode (localStorage) and by tests. Keep in sync with supabase/seed.sql.
const P = (name, who, times_per_week, minutes_each, channel, pain, error_freq, note, product = null) =>
  ({ name, who, times_per_week, minutes_each, channel, pain, error_freq, note, product });

export const DEMO = [
  {
    id: 'd0000000-0000-4000-8000-000000000001',
    share_token: 'a0000000-0000-4000-8000-000000000001',
    business_name: 'Barbearia Navalha d\'Ouro (fictícia)',
    sector: 'barbearia', employees: 4, opening_hours: 'Ter–Sáb, 9h–20h',
    software: ['AppBarber', 'Excel', 'Papel'], software_other: '',
    contact_name: 'Rui Exemplo (fictício)', contact_phone: '+351 900 000 001',
    contact_email: 'rui@barbearia-ficticia.example',
    consent_at: '2026-11-20T10:15:00Z', consent_source: 'visita',
    hourly_cost: 12, notes: 'DEMO — dados fictícios.',
    created_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T11:00:00Z',
    processes: [
      P('Marcações por WhatsApp e telefone', 'Rui (dono)', 60, 3, 'whatsapp', 5, 2,
        'Respondo a mensagens entre cortes e às vezes esqueço-me de confirmar.'),
      P('Confirmar marcações do dia seguinte', 'Rececionista', 5, 25, 'whatsapp', 3, 2,
        'Há 3 ou 4 faltas por semana de pessoas que não confirmaram.'),
      P('Faltas e remarcações', 'Rececionista', 10, 5, 'telefone', 4, 1, 'Ligo a quem faltou para remarcar.'),
      P('Fecho de caixa e faturas', 'Rui (dono)', 6, 15, 'software', 3, 1, 'Passo o dia de faturas do AppBarber para o Excel.'),
      P('Controlo de stock de produtos', 'Barbeiro sénior', 1, 45, 'papel', 2, 2, 'Ficamos sem cera e só damos conta quando acaba.'),
      P('Publicações no Instagram', 'Rui (dono)', 3, 30, 'software', 2, 0, ''),
      P('Pedidos de cartões de oferta', 'Rececionista', 2, null, 'whatsapp', 2, 1, 'Não sei quanto tempo demora.'),
    ],
  },
  {
    id: 'd0000000-0000-4000-8000-000000000002',
    share_token: 'a0000000-0000-4000-8000-000000000002',
    business_name: 'Gabinete Contas Claras (fictício)',
    sector: 'contabilidade', employees: 6, opening_hours: 'Seg–Sex, 9h–18h',
    software: ['Primavera', 'Excel', 'Papel'], software_other: 'Portal das Finanças',
    contact_name: 'Ana Exemplo (fictícia)', contact_phone: '+351 900 000 002',
    contact_email: 'ana@contas-ficticias.example',
    consent_at: '2026-11-25T14:30:00Z', consent_source: 'formulario',
    hourly_cost: 18, notes: 'DEMO — dados fictícios.',
    created_at: '2026-11-25T14:00:00Z', updated_at: '2026-11-26T09:00:00Z',
    processes: [
      P('Recolha de faturas dos clientes por email', 'Duas técnicas', 40, 6, 'email', 5, 3,
        'Os clientes mandam fotos tortas e PDFs de 10 páginas; perdemos documentos todos os meses.'),
      P('Lançamento de documentos no Primavera', 'Duas técnicas', 25, 10, 'software', 4, 2, 'É copiar números de um lado para o outro.'),
      P('Responder a perguntas de clientes por telefone', 'Ana (sócia)', 30, 6, 'telefone', 4, 1,
        'São sempre as mesmas perguntas: prazos, IRS, o que falta entregar.'),
      P('Lembretes de prazos fiscais aos clientes', 'Estagiário', 15, 8, 'email', 3, 1, ''),
      P('Ficha de clientes em Excel desatualizada', 'Ana (sócia)', 5, 20, 'software', 3, 2, 'Cada pessoa tem a sua versão do Excel.'),
      P('Passwords partilhadas em post-its', 'Todos', null, null, 'papel', 4, 0, 'Sabemos que é um risco.'),
    ],
  },
];
