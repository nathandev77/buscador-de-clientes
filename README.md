# 🚀 LeadHunter Dev - Buscador de Clientes Locais & CRM de Prospecção para Desenvolvedores Web

Uma plataforma completa criada sob medida para Desenvolvedores Web, Freelancers e Agências encontrarem negócios locais próximos, auditarem sua presença digital e fecharem projetos de **Landing Pages, Sites Institucionais, E-commerces e Sistemas Web**.

---

## 🌟 Funcionalidades Principais

### 1. 📡 Radar de Comércios Locais (100% Gratuito)
- Busca automatizada de empresas em qualquer raio de distância (500m até 20km).
- Funciona por **Geolocalização GPS Automática** ou digitando **Bairro/Cidade/CEP**.
- Categorias mapeadas:
  - 🩺 **Saúde & Beleza**: Clínicas, Dentistas, Médicos, Estética, Salões.
  - 🍕 **Alimentação**: Restaurantes, Cafés, Bares, Hamburguerias, Pizzarias.
  - 🛍️ **Comércio & Varejo**: Lojas de Roupas, Calçados, Pet Shops, Óticas.
  - ⚖️ **Escritórios & Serviços**: Advocacia, Contabilidade, Imobiliárias, Seguros.
  - 🏋️ **Fitness & Esporte**: Academias, Crossfit, Studios de Pilates.
  - 🚗 **Automotivo**: Oficinas Mecânicas, Auto Peças, Lava Rápido, Estética Automotiva.

### 2. 🎯 Detector de Oportunidades & Diagnóstico
- **Identificação de Empresas sem Site**: Marcação destacada em vermelho (*Lead Quente*) para oferta de Landing Pages.
- **Identificação de Comércios Físicos sem E-commerce**: Sugestão de Catálogo Online / Loja Virtual.
- **Identificação de Prestadores de Serviços**: Sugestão de Painéis de Agendamento Online / Sistemas ERP.
- **Auditor de Sites em Tempo Real**: Testa velocidade de resposta, status HTTP e certificado HTTPS/SSL.

### 3. 💬 Central de Abordagem WhatsApp em 1-Clique
- Gerador de mensagens persuasivas pré-configuradas com substituição dinâmica de `{NOME_EMPRESA}`, `{CIDADE}`, `{CATEGORIA}` e `{MEU_NOME}`.
- Botão direto para iniciar conversa no WhatsApp (`wa.me`) com o pitch já preenchido.
- Atalho de cópia rápida para Direct do Instagram ou E-mail.

### 4. 📊 Funil de Vendas CRM Kanban
- Pipeline visual com Drag & Drop: *Descoberto ➔ Primeiro Contato Feito ➔ Em Conversa / Reunião ➔ Proposta Enviada ➔ Fechado 🎉 ➔ Recusado*.
- Controle de **Valor em Aberto (R$)** e **Faturamento Total Fechado**.
- Registro de anotações e histórico de cada cliente.
- Exportação em **CSV / Excel** de todos os leads encontrados e do histórico de vendas.

---

## 💻 Como Rodar o Projeto

1. Abra o terminal na pasta do projeto:
```bash
npm start
```
2. Acesse no seu navegador:
```
http://localhost:3000
```

---

## 📁 Estrutura de Arquivos

```
buscador-de-clientes/
├── package.json
├── README.md
├── server/
│   ├── index.js                  # Servidor Express e rotas de API
│   ├── services/
│   │   ├── overpassService.js    # Motor de busca OpenStreetMap / Overpass & Geocoding
│   │   ├── auditService.js       # Auditor de sites e scripts de vendas
│   │   └── crmDatabase.js        # Banco de dados local para gerenciamento do pipeline
│   └── data/
│       ├── leads.json            # Persistência de leads salvos
│       └── settings.json         # Perfil do desenvolvedor
└── public/
    ├── index.html                # Interface Web completa (Dark Glassmorphic)
    ├── styles/
    │   ├── main.css              # Design System, temas e modais
    │   └── kanban.css            # Estilos do pipeline Kanban
    └── js/
        ├── app.js                # Orquestrador da aplicação
        ├── map.js                # Mapa interativo Leaflet
        ├── prospector.js         # Mecanismo do radar de leads
        ├── crm.js                # Gestão do Kanban e cálculos financeiros
        └── copyGenerator.js      # Gerador de links e copys do WhatsApp
```

---

## 🎯 Dica de Prospecção para Devs Web

1. Use o filtro **"🔥 Sem Site Detectado"** para começar pelas empresas com maior chance de fechamento imediato.
2. Ao clicar no botão **"Abordar"**, o WhatsApp abre com o script consultivo. O objetivo da primeira mensagem **não é vender o site**, e sim agendar uma conversa de 5 minutos para apresentar uma demonstração.
3. Arraste o lead para **"Em Conversa"** ou **"Proposta Enviada"** e insira o valor estimado do projeto (ex: R$ 1.500,00 para Landing Page ou R$ 3.500,00 para E-commerce/Sistema).
