// Labels and preset process lists (PT-PT). Presets carry only name + channel: no numbers are pre-filled.

export const SECTORS = {
  barbearia: 'Barbearia / cabeleireiro',
  clinica: 'Clínica',
  restaurante: 'Restaurante / café',
  contabilidade: 'Contabilidade',
  loja: 'Loja',
  outro: 'Outro',
};

export const SOFTWARE = ['AppBarber', 'Fresha', 'PHC', 'Primavera', 'Moloni', 'Excel', 'Papel'];

export const CHANNELS = { whatsapp: 'WhatsApp', email: 'Email', telefone: 'Telefone', papel: 'Papel', software: 'Software' };

export const ERRORS = ['Nunca', 'Raramente', 'Às vezes', 'Frequentemente'];

export const PRODUCT_KEYS = ['whatsapp', 'crm', 'admin', 'equipa'];

const p = (name, channel) => ({ name, channel });

export const PRESETS = {
  barbearia: [
    p('Marcações por WhatsApp e telefone', 'whatsapp'),
    p('Confirmar marcações do dia seguinte', 'whatsapp'),
    p('Faltas e remarcações', 'telefone'),
    p('Responder a perguntas de preços e horários', 'whatsapp'),
    p('Fecho de caixa e faturas', 'software'),
    p('Controlo de stock de produtos', 'papel'),
    p('Ficha e histórico de clientes', 'papel'),
    p('Publicações nas redes sociais', 'software'),
  ],
  clinica: [
    p('Marcações de consultas', 'telefone'),
    p('Lembretes de consultas', 'whatsapp'),
    p('Confirmações e faltas', 'telefone'),
    p('Pedidos de receitas e declarações', 'email'),
    p('Ficha e histórico de pacientes', 'software'),
    p('Faturação a seguros e acordos', 'software'),
    p('Responder a perguntas frequentes', 'whatsapp'),
    p('Consentimentos RGPD em papel', 'papel'),
  ],
  restaurante: [
    p('Reservas por telefone e WhatsApp', 'telefone'),
    p('Encomendas para fora / take-away', 'whatsapp'),
    p('Encomendas a fornecedores', 'telefone'),
    p('Controlo de stock e validades', 'papel'),
    p('Escalas e horários da equipa', 'papel'),
    p('Fecho de caixa e faturas', 'software'),
    p('Responder a avaliações online', 'software'),
    p('Perguntas sobre menu e alergénios', 'whatsapp'),
  ],
  contabilidade: [
    p('Recolha de faturas e documentos dos clientes', 'email'),
    p('Lançamento de documentos', 'software'),
    p('Lembretes de prazos fiscais', 'email'),
    p('Responder a perguntas de clientes', 'telefone'),
    p('Pedidos de documentos em falta', 'email'),
    p('Ficha de clientes e obrigações', 'software'),
    p('Processamento de salários', 'software'),
    p('Gestão de passwords e acessos', 'papel'),
  ],
  loja: [
    p('Perguntas de clientes por WhatsApp e Instagram', 'whatsapp'),
    p('Encomendas e reservas de produtos', 'whatsapp'),
    p('Controlo de stock', 'papel'),
    p('Encomendas a fornecedores', 'email'),
    p('Fecho de caixa e faturas', 'software'),
    p('Base de clientes e fidelização', 'papel'),
    p('Publicações nas redes sociais', 'software'),
    p('Formação de novos funcionários', 'papel'),
  ],
};
