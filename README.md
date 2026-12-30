# Meu Canto

Aplicativo para fotografar cômodos da casa, pedir mudanças de estilo à IA e guardar tudo por ambiente.

O escopo, as decisões e as fases estão em [docs/planejamento.md](docs/planejamento.md). O visual está em [DESIGN.md](DESIGN.md).

## Rodar localmente

1. Instale as dependências: `bun install`
2. Copie `.env.example` para `.env` e preencha
3. Crie as tabelas: `bun run db:migrar`
4. Abra o app: `bun run dev`, em http://localhost:3000

Sem `RESEND_API_KEY`, o código de acesso aparece no terminal em vez de ir por e-mail.

### Testar o microfone no celular

O navegador só libera o microfone em `https` ou `localhost`, e em casa o celular abre o app por `http://IP:3000`. Para testar no Chrome do Android:

1. Abra `chrome://flags/#unsafely-treat-insecure-origin-as-secure`
2. Escreva o endereço do app, como `http://192.168.0.10:3000`, e escolha Enabled
3. Reinicie o Chrome pelo botão que aparece embaixo

Faça isso só em aparelhos de teste. Em produção, com `https`, não é preciso.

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
| `bun run imagens:comparar` | Compara modelos da OpenAI com as fotos de `fotos-de-teste/`. Gasta crédito |
| `bun run fotos:conferir` | Testa o bucket do `.env`: envio, leitura, privacidade e exclusão |

## Ver o que está acontecendo

Cada pedido que chega ao servidor vira uma linha no terminal:

```text
21:06:37 INFO  POST confirmarEnvioFn status=200 ms=7 banco=2x/2ms bucket=2x/3ms sessao=6go9m1e4 usuario=FR8FPwWV pedido=3feb9aa9
21:06:30 AVISO POST /api/auth/sign-in/email-otp status=400 ms=24 motivo=INVALID_OTP pedido=39a0f5a6
21:06:48 AVISO celular chamada.nao_saiu alvo=iniciarEnvioFn mensagem=TypeError: Failed to fetch atraso_s=6 sessao=6go9m1e4
```

- `banco`, `bucket` e `email`: quantas chamadas e quanto tempo em cada serviço.
- `pedido`: o mesmo em todas as linhas de um pedido.
- `sessao`: a mesma visita, tanto no servidor quanto no celular.
- `perguntarFn` e `descreverEstiloFn`: a conversa e os estilos, com `tokens` de entrada e saída e `custo_usd`. O texto das perguntas nunca é registrado.
- `ditarFn`: a fala que virou texto, com `segundos` e `custo_usd`. Nem o áudio nem o texto são guardados ou registrados.
- `celular ditado.falhou`: o microfone não abriu. A `etapa` diz se foi negado, se não existe ou se faltou `https`.
- `geracao.executar`: a criação das imagens em segundo plano, com modelo, resultado e `custo_usd`.
- Linhas `celular`: o que o servidor não veria sozinho, como chamadas que não saíram, envios ao bucket e telas que quebraram. Sem internet, ficam guardadas e chegam depois, com `atraso_s`.

| Nível | Quando aparece |
|---|---|
| `ERRO` | O servidor falhou, ou banco, bucket ou e-mail falharam |
| `AVISO` | Pedido recusado, demora acima do normal ou problema no celular |
| `INFO` | Pedido atendido |
| `DEBUG` | Fotos exibidas e recebimento dos relatos |

Para ver menos, use `NIVEL_DE_LOG=aviso` no `.env`. Em produção, cada linha sai em JSON, no formato do Cloud Logging.

Ao registrar algo novo, use `src/server/registro.server.ts` e nunca inclua códigos de acesso, e-mails completos, nomes de ambientes ou URLs assinadas.

## Onde fica cada coisa

- `src/routes`: páginas e rotas de API
- `src/server`: código que só roda no servidor (login, banco, fotos, e-mail, registros)
- `drizzle`: migrações do banco
