# Meu Canto

Aplicativo para fotografar cômodos da casa, pedir mudanças de estilo à IA e guardar tudo por ambiente.

O escopo, as decisões e as fases estão em [docs/planejamento.md](docs/planejamento.md). O visual está em [DESIGN.md](DESIGN.md).

## Rodar localmente

1. Instale as dependências: `bun install`
2. Copie `.env.example` para `.env` e preencha
3. Crie as tabelas: `bun run db:migrar`
4. Abra o app: `bun run dev`, em http://localhost:3000

Sem `RESEND_API_KEY`, o código de acesso aparece no terminal em vez de ir por e-mail.

## Comandos

| Comando | O que faz |
|---|---|
| `bun run dev` | Abre o app neste computador |
| `bun run dev:rede` | Abre também para o celular na mesma rede |
| `bun run test` | Roda os testes, sem precisar do Neon |
| `bun run tipos` | Confere os tipos |
| `bun run check` | Confere estilo e problemas no código |
| `bun run db:gerar` | Cria uma migração a partir do esquema |
| `bun run db:migrar` | Aplica as migrações no banco do `.env` |
| `bun run fotos:conferir` | Testa o bucket do `.env`: envio, leitura, privacidade e exclusão |

## Onde fica cada coisa

- `src/routes`: páginas e rotas de API
- `src/server`: código que só roda no servidor (login, banco, fotos, e-mail)
- `drizzle`: migrações do banco
