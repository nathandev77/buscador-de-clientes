/**
 * COPY GENERATOR & OUTREACH SCRIPTS ENGINE
 */

const CopyGenerator = {
  // Built-in scripts
  scripts: [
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

Vocês já pensaram em ter uma Loja Virtual própria (ou um Catálogo Digital com checkout direto no WhatsApp) para receber pedidos automaticamente 24 horas por dia sem pagar comissões abusivas de plataformas de terceiros?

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
  ],

  // Render message replacing all placeholders
  render(template, lead, developerName = 'Nathan') {
    let text = template || '';
    text = text.replace(/{MEU_NOME}/g, developerName || 'Nathan');
    text = text.replace(/{NOME_EMPRESA}/g, lead.name || 'sua empresa');
    text = text.replace(/{CIDADE}/g, lead.city || lead.suburb || 'nossa região');
    text = text.replace(/{CATEGORIA}/g, lead.category || 'comércio');
    text = text.replace(/{ENDERECO}/g, lead.address || '');
    return text;
  },

  // Generate WhatsApp web link with pre-filled message
  buildWhatsAppUrl(phoneRawOrDigits, messageText) {
    if (!phoneRawOrDigits) return null;
    let digits = String(phoneRawOrDigits).replace(/\D/g, '');
    if (digits.startsWith('0') && digits.length >= 11) {
      digits = digits.substring(1);
    }
    if (digits.length === 10 || digits.length === 11) {
      digits = '55' + digits;
    }
    const encodedText = encodeURIComponent(messageText || '');
    return `https://wa.me/${digits}?text=${encodedText}`;
  },

  // Copy text to clipboard
  async copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    } else {
      // Fallback
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand('copy');
        textArea.remove();
        return true;
      } catch (err) {
        textArea.remove();
        return false;
      }
    }
  }
};
