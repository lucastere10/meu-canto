# Meu Canto

Aplicativo para fotografar cômodos da casa, pedir mudanças de estilo à IA e guardar tudo por ambiente.

O escopo, as decisões e as fases estão em [docs/planejamento.md](docs/planejamento.md). O visual está em [DESIGN.md](DESIGN.md).

## Rodar localmente

1. Instale as dependências: `bun install`
2. Copie `.env.example` para `.env` e preencha
3. Crie as tabelas: `bun run db:migrar`
4. Abra o app: `bun run dev`, em http://localhost:3000

Em desenvolvimento, nenhum e-mail sai: o código de acesso e as mensagens de contato aparecem no terminal, mesmo com `RESEND_API_KEY` preenchida.

### Testar o microfone e o compartilhamento no celular

O navegador só libera os dois em `https`. Para abrir o app assim na rede de casa:

1. Rode `bun run dev:https` no lugar de `bun run dev:rede`
2. No celular, abra `https://IP-DO-COMPUTADOR:3000`, com o `s`
3. No aviso de conexão não particular, toque em **Avançado** e siga para o endereço
4. Entre de novo com o código: o login do endereço `http` não vale no `https`

O aviso aparece porque o certificado é feito neste computador, e não por uma empresa reconhecida. Pode voltar a aparecer depois de alguns dias. O `.env` continua com `http`; o comando faz a troca sozinho.

## Comandos

| Comando | O que faz |
|---|---|
| `bun run dev` | Abre o app neste computador |
| `bun run dev:rede` | Abre também para o celular na mesma rede |
| `bun run dev:https` | O mesmo, em `https`, para usar microfone e compartilhar |
| `bun run test` | Roda os testes, sem precisar do Neon |
| `bun run producao` | Gera e abre a versão de produção, que exige toda a configuração dela |
| `bun run tipos` | Confere os tipos |
| `bun run check` | Confere estilo e problemas no código |
| `bun run db:gerar` | Cria uma migração a partir do esquema |
| `bun run db:migrar` | Aplica as migrações no banco do `.env` |
| `bun run imagens:comparar` | Compara modelos da OpenAI com as fotos de `fotos-de-teste/`. Gasta crédito |
| `bun run fotos:conferir` | Testa o bucket do `.env`: envio, leitura, privacidade e exclusão |

## Publicar

Um envio para uma branch `release/x.y.z` publica no Cloud Run. O passo a passo está em [docs/publicacao.md](docs/publicacao.md).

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
- `abrirDitadoFn` e `celular ditado.concluido`: um ditado ao vivo que começou e terminou, com `ms` e `custo_usd` calculado pela duração. O som vai direto do celular para a OpenAI.
- `celular ditado.falhou`: a `etapa` diz o que houve. `negado`, `sem_microfone` e `sem_suporte` são do microfone; `som_ao_vivo` e `ao_vivo` indicam que o app passou para a gravação de reserva.
- `ditarFn`: a gravação de reserva virou texto, com `segundos` e `custo_usd`. Nem o áudio nem o texto são guardados ou registrados.
- `geracao.executar`, ou `POST /api/tarefas/geracao` em produção: a criação das imagens em segundo plano, com modelo, resultado e `custo_usd`.
- `contato.robo` e `contato.limite_atingido`: mensagens da página pública que foram barradas. O conteúdo das mensagens nunca é registrado.
- `Falha no servidor, pedido 3feb9aa9`: é só isso que o navegador recebe quando algo falha. Procure esse `pedido` no terminal para ver o erro completo.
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
- `public`: ícones, manifesto, service worker e as fotos da sala de exemplo
- `servidor.ts`: servidor de produção, com `Dockerfile` e `cloudbuild.yaml`
- `drizzle`: migrações do banco
