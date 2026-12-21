# demo-sync

Lê Google Docs de resumos de demo de uma pasta no Drive e cria interações automáticas no Ploomes CRM.

## Pré-requisitos

- Node.js 18+
- Projeto no Google Cloud com as APIs ativadas:
  - Google Drive API
  - Google Docs API
  - Google Calendar API
- Credenciais OAuth2 (Client ID + Secret)

## Setup

### 1. Instalar dependências

```bash
npm install
```

### 2. Configurar .env

```bash
cp .env.example .env
```

Preencha `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` com as credenciais do Google Cloud.

### 3. Autenticar com Google

```bash
npm run auth
```

Abrirá um link no terminal. Acesse, autorize e cole o código. O `GOOGLE_REFRESH_TOKEN` será exibido para adicionar no `.env`.

### 4. Testar agora

```bash
npm run now
```

### 5. Rodar com cron automático

```bash
npm start
# Roda todo dia às 21h por padrão
```

### 6. Deploy na VPS (pm2)

```bash
npm run build
pm2 start dist/index.js --name demo-sync
pm2 save
```

## Variáveis de ambiente

| Variável | Descrição |
|----------|-----------|
| `GOOGLE_CLIENT_ID` | Client ID do OAuth2 |
| `GOOGLE_CLIENT_SECRET` | Client Secret do OAuth2 |
| `GOOGLE_REFRESH_TOKEN` | Token gerado pelo `npm run auth` |
| `DRIVE_FOLDER_ID` | ID da pasta no Google Drive |
| `PLOOMES_USER_KEY` | Chave da API do Ploomes |
| `CRON_SCHEDULE` | Expressão cron (padrão: `0 21 * * *`) |
| `TZ` | Fuso horário (padrão: `America/Sao_Paulo`) |
| `SUPABASE_URL` | Endereço do projeto no Supabase |
| `SUPABASE_SERVICE_KEY` | Chave de serviço do Supabase, só no servidor. Com a chave pública o serviço não sobe |
| `PAINEL_SENHA` | Senha do painel, gerada ao acaso, com 16 caracteres ou mais. Sem ela ninguém entra |
| `DASHBOARD_PORT` | Porta do painel (padrão: 3000) |
| `CLEANUP_TOKEN` | Libera as rotas de manutenção (`/api/cleanup-dupes`, `/api/delete-interaction`, `/api/run-followups`). Sem ela, as três recusam tudo |

## Painel

A página pede a senha (`PAINEL_SENHA`) e só conversa com `/api/painel/*`. O navegador não recebe chave nem endereço do banco.

- Sessão de 12 horas em cookie que o JavaScript não lê, guardada na memória: reiniciar o serviço ou trocar a senha derruba todas.
- Cinco senhas erradas travam o endereço por 15 minutos. Mil no total travam novas entradas pelo mesmo tempo, até de quem tem a senha certa: aparece no log, e reiniciar o serviço libera.
- "Enviar documento" e "Reprocessar" pedem direto ao servidor. Gravar em `manual_triggers` pelo banco não dispara mais nada.
- O endereço da Vercel só redireciona para o do Coolify.

Ver a tela com dados inventados: `npm run painel:teste` e abrir `http://localhost:3012` (senha em `testes/painel-local.ts`).

## Como acha o cliente

`src/tools/match.ts` compara nomes, e a regra é uma só: na dúvida, não grava em cliente nenhum (o documento fica como "não encontrado").

- Palavra inteira, e nenhuma some do nome: a diferença entre os dois só pode ser um ramo ou um lugar que um lado informa e o outro não
  ("Orvalho" casa com "Orvalho Engenharia"; "Orvalho Engenharia" não casa com "Orvalho Contabilidade").
- Só ramo, lugar ou prenome em comum não basta. Nomes de 2 letras, como "3e", contam. Mais de um cliente possível: nenhum.
- Evento da agenda: precisa ter o nome do cliente. Título sem nome só vale se houver um único igual a menos de 24 h.
- Se a lista de documentos já processados não vier do Supabase, a rodada para, para não gravar tudo de novo.

Testes, sem rede: `npm test`.

## Logs

- Docs processados: `data/processed.json`
- Empresas não encontradas aparecem no log para revisão manual
