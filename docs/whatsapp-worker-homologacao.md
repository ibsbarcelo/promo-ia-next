# WhatsApp worker — configuração de homologação

Este worker Baileys é um processo separado do servidor Next.js. Não o inicie no mesmo processo público do site.

## Estado atual

- O worker está em `scripts/whatsapp-worker.ts`; comando: `npm run whatsapp:worker`.
- A sessão e as chaves de autenticação são cifradas no PostgreSQL.
- O worker atende um único usuário por instância.
- A sincronização de grupos foi implementada por solicitação autenticada: o painel grava um pedido e o worker conectado consulta os grupos participantes e atualiza os grupos na tabela `WhatsAppGroup`.
- Grupos sincronizados recebem `source=WHATSAPP_SYNC` e um `whatsappJid` interno. Grupos cadastrados manualmente continuam preservados.
- **Envio automático de mensagens ainda não está implementado.** Não ativar a automação nem criar entregas de teste até a etapa de envio estar pronta e validada.

## Variáveis obrigatórias

Somente no ambiente privado do worker:

- `DATABASE_URL`: URL do PostgreSQL de homologação.
- `WHATSAPP_WORKER_USER_ID`: ID interno da conta Promo IA.
- `WHATSAPP_SESSION_ENCRYPTION_KEY`: chave aleatória de 32 bytes codificada em Base64.

Gere a chave num terminal seguro com Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Copie diretamente para o gerenciador de variáveis do serviço. Não a envie por chat nem a salve no repositório. Não reutilize `AUTH_SECRET`.

## Render

- Runtime: Node.
- Build: `npm install --no-audit --no-fund`.
- Start: `npm run whatsapp:worker`.
- Região: Ohio.
- Plano contínuo pago: o plano Starter exibido no painel é cobrado mensalmente.

## Segurança e limites

- A conexão usa Baileys, uma integração não oficial, sujeita a alterações e restrições do WhatsApp.
- Testar apenas com o número próprio dedicado e grupos autorizados.
- Sincronizar grupos não envia mensagens.
- Manter a automação desativada até a implementação do envio, dos limites e dos testes de idempotência.
