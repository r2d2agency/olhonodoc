# Configurar o primeiro superadmin

O primeiro SUPERADMIN deve ser criado pelo terminal do serviço, com `DATABASE_URL` configurada:

```sh
ADMIN_NAME="Administrador" ADMIN_EMAIL="admin@seudominio.com" ADMIN_PASSWORD="<defina-uma-senha-forte>" npm run db:create-admin
```

Depois, o acesso administrativo usa sempre o e-mail e a senha cadastrados. No painel, um SUPERADMIN pode cadastrar uma conta como `ADMIN`; a conta poderá então ser promovida explicitamente para `SUPERADMIN`.

O fluxo normal não depende de código OTP nem de `ADMIN_INVITE_CODE`.
