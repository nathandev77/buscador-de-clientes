const axios = require('axios');

// Default Cold Outreach WhatsApp & Email Scripts tailored for Web Developers
const DEFAULT_SCRIPTS = [
  {
    id: 'script_sem_site',
    title: '🔥 Abordagem Consultiva: Sem Site (Landing Page / Site Institucional)',
    type: 'sem_site',
    tag: 'Landing Page & Google',
    template: `Olá, tudo bem? Aqui é o {MEU_NOME}, sou desenvolvedor web aqui da região de {CIDADE}.

Estava pesquisando no Google por empresas de {CATEGORIA} e encontrei o perfil da *{NOME_EMPRESA}*.

Notei que vocês ainda não possuem um site profissional ou landing page oficial registrada. Hoje, mais de 80% das pessoas buscam direto no Google antes de entrar em contato ou comprar.

Eu desenvolvo sites rápidos, modernos e otimizados para atrair novos clientes todos os dias. 

Você teria 5 minutinhos essa semana para eu te mostrar um modelo de página que montei focado no seu nicho? Sem compromisso nenhum! 🚀`
  },
  {
    id: 'script_ecommerce',
    title: '🛍️ Abordagem para Comércios & Lojas: E-commerce / Catálogo Online',
    type: 'ecommerce',
    tag: 'E-commerce & Catálogo',
    template: `Olá, equipe da *{NOME_EMPRESA}*, tudo bem?

Sou o {MEU_NOME}, especialista em lojas virtuais e sistemas de vendas online aqui em {CIDADE}.

Achei a loja de vocês muito interessante e notei que vocês têm um catálogo incrível de produtos! 

Vocês já pensaram em ter uma Loja Virtual própria (ou um Cardápio/Catálogo com checkout direto no WhatsApp) para receber pedidos automaticamente 24 horas por dia sem pagar comissões abusivas de plataformas de terceiros?

Posso te enviar um exemplo rápido de como outros comércios aumentaram as vendas com isso? Abraços!`
  },
  {
    id: 'script_sistema_agendamento',
    title: '📅 Abordagem para Serviços: Sistema Web & Agendamento Automático',
    type: 'erp_system',
    tag: 'Sistema Web & ERP',
    template: `Olá, tudo bem? Falando com o responsável pela *{NOME_EMPRESA}*?

Meu nome é {MEU_NOME}, sou desenvolvedor de softwares e sistemas sob medida aqui na nossa região.

Trabalho criando ferramentas para empresas de {CATEGORIA} automatizarem agendamentos de clientes, controle financeiro e confirmações automáticas por WhatsApp, economizando horas da equipe todos os dias.

Queria te fazer uma pergunta rápida: como vocês estão gerenciando os agendamentos e o fluxo de clientes hoje? Teria interesse em conhecer uma solução simples e prática?`
  },
  {
    id: 'script_redesign',
    title: '⚡ Abordagem de Redesign: Modernização de Site Existente',
    type: 'redesign',
    tag: 'Redesign & Velocidade',
    template: `Olá, equipe da *{NOME_EMPRESA}*, tudo bem?

Meu nome é {MEU_NOME}, sou desenvolvedor web aqui de {CIDADE}.

Estava navegando pelo site de vocês e gostei muito da proposta da empresa! Porém, fiz um teste rápido de velocidade e notei alguns pontos que poderiam estar convertendo muito mais visitantes em clientes no celular (mobile) e no Google.

Eu ajudo empresas locais a modernizarem seus sites com design premium e carregamento instantâneo.

Gostaria de receber um diagnóstico gratuito com 3 melhorias práticas que vocês podem aplicar no site?`
  }
];

// Audit an external URL
async function auditWebsiteUrl(targetUrl) {
  if (!targetUrl) {
    return {
      status: 'no_url',
      isOnline: false,
      message: 'Nenhum site informado.'
    };
  }

  let fullUrl = targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`;
  const startTime = Date.now();

  try {
    const response = await axios.get(fullUrl, {
      timeout: 7000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      validateStatus: () => true // Don't throw on 4xx/5xx to inspect status
    });

    const responseTimeMs = Date.now() - startTime;
    const isHttps = fullUrl.startsWith('https://');
    const statusCode = response.status;
    const isOnline = statusCode >= 200 && statusCode < 400;

    let issues = [];
    if (!isHttps) issues.push('Não utiliza certificado de segurança HTTPS (Alerta de Não Seguro)');
    if (responseTimeMs > 2500) issues.push(`Tempo de resposta lento (${responseTimeMs}ms)`);
    if (statusCode >= 400) issues.push(`Retornou código de erro HTTP ${statusCode}`);

    return {
      url: fullUrl,
      isOnline: isOnline,
      statusCode: statusCode,
      responseTimeMs: responseTimeMs,
      isHttps: isHttps,
      issues: issues,
      verdict: isOnline 
        ? (issues.length === 0 ? 'Site funcional e rápido' : 'Site necessita de melhorias/otimização')
        : 'Site fora do ar ou com erro'
    };
  } catch (error) {
    return {
      url: fullUrl,
      isOnline: false,
      error: error.message,
      issues: ['Não foi possível conectar ao servidor do site (possível domínio expirado ou fora do ar)'],
      verdict: 'Site inacessível / Oportunidade crítica para nova página'
    };
  }
}

// Format message replacing variables
function renderScriptMessage(template, lead, developerName = 'Nathan') {
  let message = template;
  message = message.replace(/{MEU_NOME}/g, developerName || 'Nathan');
  message = message.replace(/{NOME_EMPRESA}/g, lead.name || 'sua empresa');
  message = message.replace(/{CIDADE}/g, lead.city || lead.suburb || 'sua cidade');
  message = message.replace(/{CATEGORIA}/g, lead.category || 'comércio');
  message = message.replace(/{ENDERECO}/g, lead.address || '');
  return message;
}

module.exports = {
  DEFAULT_SCRIPTS,
  auditWebsiteUrl,
  renderScriptMessage
};
