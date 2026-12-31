# Publicar no Google Cloud

Um envio para uma branch `release/x.y.z` testa, gera a imagem, atualiza o banco e publica no Cloud Run. O roteiro está no `cloudbuild.yaml`. Este arquivo lista o que precisa existir antes.

Projeto `caldas-projects-dev`, região `us-central1`. Os comandos são para o PowerShell, na pasta do projeto.

## O que será criado

| Recurso | Nome |
|---|---|
| Conta de serviço | `meucanto-sa` |
| Imagens | `meucanto-images`, no Artifact Registry |
| Fila | `meucanto-geracoes`, no Cloud Tasks |
| Segredo | `meucanto-env`, um só |
| Gatilho | `trigger-meucanto` |
| Serviço | `meucanto-web`, criado pela primeira publicação |

A `cloud-build-sa` já existe e já tem as permissões necessárias. Não há worker nem scheduler: a fila chama o próprio app.

## 1. Conta, imagens e fila

```powershell
gcloud iam service-accounts create meucanto-sa --project=caldas-projects-dev --display-name="Meu Canto Runtime"
```

```powershell
gcloud artifacts repositories create meucanto-images --project=caldas-projects-dev --location=us-central1 --repository-format=docker --description="Imagens do Meu Canto"
```

Guarda as 5 imagens mais novas e apaga as outras depois de 30 dias, para não acumular custo:

```powershell
gcloud artifacts repositories set-cleanup-policies meucanto-images --project=caldas-projects-dev --location=us-central1 --policy=infra/limpeza-de-imagens.json --no-dry-run
```

```powershell
gcloud tasks queues create meucanto-geracoes --project=caldas-projects-dev --location=us-central1 --max-attempts=3 --min-backoff=10s --max-concurrent-dispatches=3
```

```powershell
gcloud tasks queues add-iam-policy-binding meucanto-geracoes --project=caldas-projects-dev --location=us-central1 --member="serviceAccount:meucanto-sa@caldas-projects-dev.iam.gserviceaccount.com" --role=roles/cloudtasks.enqueuer
```

## 2. Neon

No projeto do Neon, use uma branch só para o app publicado, sem os dados de teste, com um bucket privado chamado `fotos`. As tabelas são criadas pela publicação.

Se a branch vier com as tabelas prontas, como na opção que copia só a estrutura, copie também as linhas de `drizzle.__drizzle_migrations`. Sem elas, a publicação tenta criar as tabelas de novo e para com erro.

Anote o endereço do banco (com pool), o endereço do bucket e o par de chaves dele.

## 3. Segredo

O Secret Manager cobra por segredo, então os cinco valores ficam em um só. Crie o arquivo `.env.producao`, que o Git ignora:

```text
DATABASE_URL=
BETTER_AUTH_SECRET=
OPENAI_API_KEY=
RESEND_API_KEY=
AWS_SECRET_ACCESS_KEY=
```

Para o `BETTER_AUTH_SECRET`, gere um valor novo, diferente do que você usa em casa:

```powershell
bun -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Uma chave da OpenAI só para o app publicado ajuda a separar os gastos.

```powershell
gcloud secrets create meucanto-env --project=caldas-projects-dev --replication-policy=user-managed --locations=us-central1 --data-file=.env.producao
```

A permissão vale só para este segredo, e não para os dos outros projetos:

```powershell
gcloud secrets add-iam-policy-binding meucanto-env --project=caldas-projects-dev --member="serviceAccount:meucanto-sa@caldas-projects-dev.iam.gserviceaccount.com" --role=roles/secretmanager.secretAccessor
```

Depois, apague o `.env.producao` ou guarde o conteúdo em um gerenciador de senhas.

## 4. GitHub

```powershell
gh repo create lucastere10/meu-canto --public --source=. --remote=origin
```

```powershell
git push -u origin main develop
```

Conecte o repositório ao Cloud Build em [Gatilhos > Conectar repositório](https://console.cloud.google.com/cloud-build/triggers;region=us-central1/connect?project=caldas-projects-dev), como nos outros projetos.

## 5. Gatilho

Crie no console, em `us-central1`:

| Campo | Valor |
|---|---|
| Nome | `trigger-meucanto` |
| Evento | Envio para uma branch |
| Branch | `^release/[0-9]+\.[0-9]+\.[0-9]+$` |
| Configuração | Arquivo `cloudbuild.yaml` do repositório |
| Conta de serviço | `cloud-build-sa` |

E estas variáveis de substituição, que não ficam no GitHub:

| Variável | Valor |
|---|---|
| `_APP_URL` | `https://meucanto-web-399951936554.us-central1.run.app`, até o domínio entrar |
| `_EMAILS_AUTORIZADOS` | Quem pode entrar, separado por vírgula |
| `_EMAIL_DE_CONTATO` | Quem recebe as mensagens da página pública |
| `_AWS_ENDPOINT_URL_S3` | Endereço do bucket do Neon |
| `_AWS_ACCESS_KEY_ID` | Identificador da chave do bucket |

Se faltar alguma, a publicação para no primeiro passo e diz qual.

## 6. Publicar

```powershell
git switch -c release/1.0.0 develop
```

```powershell
git push -u origin release/1.0.0
```

A imagem recebe três tags: o commit, a versão (`1.0.0`) e `latest`. Se a configuração estiver errada, a versão nova não recebe acessos e a anterior continua no ar.

Com tudo funcionando, feche a release no Git flow: leve para a `main`, crie a tag `v1.0.0` e traga de volta para a `develop`.

## 7. Domínio

1. Em Cloud Run > Mapeamentos de domínio, ligue `meucanto.caldasdev.com.br` ao serviço `meucanto-web`.
2. No Hostinger, crie o registro CNAME `meucanto` apontando para `ghs.googlehosted.com`.
3. Espere o certificado, que pode levar algumas horas.
4. No gatilho, troque `_APP_URL` para `https://meucanto.caldasdev.com.br` e execute-o de novo na mesma branch.

O login vale só no endereço de `_APP_URL`. Instale no celular dela apenas depois deste passo: a instalação fica presa ao endereço.

## Conferir depois de publicar

- [ ] Entrar com o código recebido por e-mail
- [ ] Enviar uma foto e criar uma imagem, com o celular bloqueado no meio
- [ ] Ditar um pedido e compartilhar uma versão
- [ ] Enviar um contato pela página pública
- [ ] Instalar o app no celular, já com o domínio final

## No dia a dia

**Trocar um segredo.** Edite o `.env.producao` completo, crie a versão nova e publique de novo:

```powershell
gcloud secrets versions add meucanto-env --project=caldas-projects-dev --data-file=.env.producao
```

Depois destrua a versão antiga, porque ela continua sendo cobrada. Não dá para desfazer. Para a versão 1:

```powershell
gcloud secrets versions destroy 1 --secret=meucanto-env --project=caldas-projects-dev
```

Trocar o `BETTER_AUTH_SECRET` faz todos entrarem de novo.

**Voltar para a versão anterior.** Veja o nome da revisão e mande os acessos para ela:

```powershell
gcloud run revisions list --service=meucanto-web --region=us-central1 --project=caldas-projects-dev
```

```powershell
gcloud run services update-traffic meucanto-web --to-revisions=NOME-DA-REVISAO=100 --region=us-central1 --project=caldas-projects-dev
```

Isso não desfaz mudanças no banco.

**Ver os registros.** No [Explorador de registros](https://console.cloud.google.com/logs/query?project=caldas-projects-dev), filtre pelo serviço `meucanto-web`. Todas as linhas de um pedido ficam ligadas ao mesmo rastro.

## Custo esperado

| Item | Por mês |
|---|---|
| Um segredo | US$ 0,06 |
| Cloud Run, build e fila | Dentro da cota grátis, dividida com os seus outros projetos |
| Imagens guardadas | Centavos: US$ 0,10 por GB além de 0,5 GB |

Os gastos com a OpenAI estão no [planejamento](planejamento.md#4-custos-previstos).
