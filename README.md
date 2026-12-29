# Promo IA

Nova aplicação independente para gestão de ofertas afiliadas, publicações e grupos.

## Stack inicial
- Next.js 15
- React 19
- TypeScript
- Lucide React

## Desenvolvimento
```bash
npm install
npm run dev
```

Abra http://localhost:3000.

## Diretrizes
- Projeto independente do repositório legado.
- Banco de dados novo, sem importação de dados.
- Segredos e credenciais devem ficar em variáveis de ambiente.
- Integrações e automações serão adicionadas em etapas, com ativação explícita.


## Banco de dados (desenvolvimento)
1. Crie um banco PostgreSQL independente para este projeto.
2. Copie `.env.example` para `.env` e configure `DATABASE_URL`.
3. Instale as dependências com `npm install`.
4. Execute `npm run db:push` para criar as tabelas a partir do schema Prisma.
5. Execute `npm run dev` e abra http://localhost:3000.

## Funcionalidades já iniciadas
- Catálogo de produtos com API de cadastro, consulta, edição e exclusão.
- Modelos de mensagem reutilizáveis.
- Rascunhos de publicação e aprovação manual.

**Importante:** esta fundação ainda não tem autenticação nem isolamento multiusuário. Não use com dados reais ou exponha publicamente antes de implementar login, autorização por usuário, proteção das rotas e validação de segurança.
