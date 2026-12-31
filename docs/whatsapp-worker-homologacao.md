# WhatsApp worker — configuração de homologação

Este worker Baileys é um processo separado do servidor Next.js. Não o inicie no mesmo processo público do site: o worker precisa permanecer ativo para receber solicitações de QR Code e código de vinculação.

## Estado atual

- O código do worker está em `scripts/whatsapp-worker.ts`.
- Comando npm: `npm run whatsapp:worker`.
- O worker usa PostgreSQL para guardar a sessão cifrada.
- A chave de cifragem nunca deve ser adicionada ao Git, a logs ou a mensagens.
- A branch de homologação é `feature/whatsapp-connection-foundation`.
- O serviço web atual está na branch `main`; não o altere para homologação.

## Variáveis obrigatórias

Configurar somente no ambiente privado do worker:

- `DATABASE_URL`: URL interna/privada do PostgreSQL de homologação.
- `WHATSAPP_WORKER_USER_ID`: ID interno da conta Promo IA que será vinculada.
- `WHATSAPP_SESSION_ENCRYPTION_KEY`: chave aleatória de 32 bytes codificada em Base64.

Gere a chave num terminal seguro com Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Copie o resultado diretamente para o gerenciador de variáveis do serviço. Não o envie por chat nem o salve no repositório. Se a chave for perdida, a sessão cifrada existente não poderá ser recuperada.

## Comandos

- Build: `npm install`
- Start: `npm run whatsapp:worker`
- Runtime: Node.js 20 ou superior (recomenda-se validar com a versão usada no CI).

## Antes do primeiro vínculo

1. Confirmar que o PostgreSQL está disponível e que o schema Prisma foi aplicado.
2. Confirmar que as três variáveis obrigatórias estão configuradas.
3. Confirmar que o worker inicia e permanece ativo.
4. Abrir Configurações no Promo IA e solicitar QR Code ou código de vinculação.
5. Vincular somente o número próprio e testar primeiro em ambiente controlado.
6. Confirmar reconexão após reiniciar o worker.

## Limitações conhecidas

- O worker atual é configurado para um único usuário por instância.
- O plano gratuito do serviço web pode suspender o processo por inatividade; por isso, não é adequado como substituto de um worker contínuo.
- O worker usa Baileys, uma integração não oficial e sujeita a mudanças e restrições do WhatsApp.
- Não habilitar disparos automáticos em massa. Usar apenas destinatários/grupos autorizados e respeitar opt-in e limites da plataforma.
