# Promo IA

Aplicação independente para gestão de ofertas afiliadas, modelos de mensagens e publicações.

## Estado atual

- Cadastro e login por e-mail e senha.
- Senhas protegidas com hash bcrypt.
- Sessão em cookie HTTP-only, SameSite=Lax e Secure em produção.
- Catálogo de produtos, modelos de mensagem e publicações.
- Isolamento dos registros por usuário nas rotas de API.
- Projeto separado do sistema legado, com banco de dados novo e vazio.

## Requisitos

- Node.js 20 ou superior.
- PostgreSQL exclusivo para esta aplicação.

## Configuração local

1. Crie um banco PostgreSQL novo. Não reutilize o banco do sistema anterior.
2. Copie `.env.example` para `.env`.
3. Configure `DATABASE_URL` com a conexão do banco novo.
4. Gere um segredo aleatório com pelo menos 32 caracteres e configure `AUTH_SECRET`.
5. Instale as dependências:

```bash
npm install
```

6. Valide o schema e crie as tabelas:

```bash
npm run db:validate
npm run db:push
```

7. Inicie o ambiente:

```bash
npm run dev
```

Abra http://localhost:3000.

## Comandos

- `npm run dev`: ambiente local.
- `npm run typecheck`: verificação TypeScript.
- `npm run db:validate`: validação do schema Prisma.
- `npm run db:generate`: gera o Prisma Client.
- `npm run db:push`: sincroniza o schema com o banco de desenvolvimento.
- `npm run db:migrate`: aplica migrações já existentes.

## Segurança e limitações

A autenticação e o isolamento inicial estão implementados, mas ainda precisam de testes automatizados e revisão de segurança. Antes de disponibilizar publicamente, implementar proteção contra tentativas repetidas de login/cadastro, observabilidade, política de recuperação de senha e testes de isolamento entre contas.

As integrações com marketplaces, envio automatizado ao WhatsApp, agendamento e métricas ainda não estão concluídas. Nenhuma publicação deve ser considerada enviada apenas por estar cadastrada ou aprovada.
