# Meu Canto: minuta e plano de desenvolvimento

Versão 11, 31/12/2026. As seis fases estão no ar em https://meucanto.caldasdev.com.br, na versão 1.1.0, que renovou o visual e reuniu a foto, as versões e as ideias em uma tela. No app publicado, falta usar o ditado, confirmar que um contato chega ao e-mail e, no celular dela, instalar o app e abrir uma foto em tela cheia.

## 1. O projeto

**Problema.** Minha mãe fotografa cômodos da casa e pede à IA versões em estilos de que ela gosta. No ChatGPT gratuito, o limite de uso faz uma ideia levar dias, e os resultados se perdem no meio das conversas.

**Solução.** Um aplicativo web instalável no celular (PWA) em que ela tira a foto, diz o que quer, recebe opções, pede ajustes e encontra tudo organizado por cômodo.

**A primeira versão deu certo se** ela conseguir, sozinha e pelo celular, ir da foto a uma versão de que gostou e achar essa imagem de novo na semana seguinte.

### O que entra

- Entrar com e-mail e código de 6 dígitos, só para e-mails autorizados
- Criar ambientes (Sala, Quarto, Varanda) e guardar fotos neles
- Gerar uma imagem a partir de uma foto e de um pedido, escrito ou falado
- Pedir ajustes em cima de uma imagem gerada
- Comparar antes e depois, favoritar, baixar e compartilhar
- Pedir ideias à IA sobre cada foto
- Usar estilos prontos e salvar os preferidos para reutilizar
- Página pública com a ideia do projeto, link do portfólio e contato

### O que fica de fora por enquanto

Uso sem internet, lojas de aplicativos, cadastro aberto ao público, pagamentos, notificações e um segundo provedor de IA.

## 2. Decisões

Aprovadas em 29/12/2026, com ajustes em 30/12/2026.

| Tema | Escolha | Motivo |
|---|---|---|
| Formato | PWA monolítico | Um projeto só, sem loja de aplicativos |
| IA | OpenAI | Já há crédito e bons resultados de uso |
| Modelo de imagem | `gpt-image-2.6-flare`, qualidade média | Melhor resultado em 3 fotos reais; levou de 8 a 11 s, contra 18 a 20 s do sunburst |
| Modelo da conversa | `gpt-6.1-terra` | Nas 3 fotos reais, sempre trouxe ideias prontas para virar imagem; o `gpt-6-luna`, mais barato, falhou em 2 de 3 |
| Imagens por pedido | Uma | Duas ficaram estranhas no uso; `OPCOES_POR_PEDIDO` permite voltar atrás |
| Antes e depois | Botão que alterna as fotos | No celular, o controle deslizante não ficou bom |
| Ideias da conversa | De 3 a 5, para marcar várias | Ela monta o conjunto e vê tudo na mesma imagem |
| Fala para texto | `gpt-live-transcribe`, com `gpt-transcribe` de reserva | O texto aparece enquanto ela fala; custa quase 4 vezes mais, mas são frações de centavo por ditado |
| Página pública | Composição "O mostruário aberto", para quem vê o portfólio | Escolhida por você entre três; puxar um tecido veste a sala |
| Imagens da página pública | Sala fictícia, criada pela OpenAI e mudada pelo próprio app | Mostra o app de verdade sem expor a casa |
| Banco e arquivos | Neon (Postgres e Object Storage) | Os dois no mesmo lugar, com plano grátis |
| Runtime | Bun | Leve; a versão 1.4.5 já está instalada |
| Login | Código de 6 dígitos por e-mail | No iPhone, um link abriria o Safari, e não o app instalado |
| Quem acessa | Lista de e-mails em variável de ambiente | Evita que estranhos gastem o crédito da OpenAI |
| E-mail | Resend | Conta e domínio já configurados |
| Consulta de status | Só enquanto houver geração em andamento | Deixa o Neon suspender quando ninguém usa |
| Design | Impeccable, com o visual "Mostruário de tecidos" | Escolhido por você entre três opções; detalhes no `DESIGN.md` |
| Hospedagem | Cloud Run em `us-central1` | Padrão que você já usa no GCP |
| Framework | TanStack Start, em vez de Next.js | App interativo, sem necessidade de SEO; 1.0 estável desde 13/10/2026 |
| Acesso ao banco | Drizzle | Leve e com tipos em TypeScript |
| Biblioteca de login | Better Auth dentro do app | Controle da lista de e-mails e envio pelo seu Resend |
| Fila em produção | Cloud Tasks, sem worker nem scheduler | A fila chama o próprio app; CPU sempre ligada poderia custar até uns US$ 44 por mês |
| Segredos | Um só no Secret Manager, com cinco valores | A cobrança é por segredo; e-mails e identificadores são variáveis comuns |
| Publicação | `cloudbuild.yaml`, em branches `release/x.y.z` | O mesmo padrão dos seus outros projetos |
| Região do Neon | Ohio (`aws-us-east-2`) | Tem storage e fica perto de `us-central1`; São Paulo ainda não tem storage |
| Organização | Por ambiente, e não por conversa | Mais fácil de achar as imagens depois |
| Registros | Linhas estruturadas, sem ferramenta externa por ora | Servem ao terminal, ao Cloud Logging e ao Grafana, se ele entrar |

O contra do TanStack Start é ser recente, com menos exemplos prontos.

## 3. Como funciona

### Geração de imagem

1. O celular reduz a foto, converte para JPEG e remove os metadados, inclusive a localização da casa.
2. A foto vai direto para o bucket privado, por uma URL assinada.
3. O pedido é gravado em `geracoes` como `pendente`, e o servidor responde na hora.
4. `enfileirarGeracao()` inicia o trabalho: no próprio processo em ambiente local, pelo Cloud Tasks em produção. A tarefa leva uma assinatura, para ninguém de fora acioná-la.
5. O servidor marca `gerando`, chama a OpenAI, salva as imagens no bucket e marca `pronta` ou `erro`.
6. A tela consulta o status a cada 2 segundos e para quando não há mais nada em andamento.

Regras que evitam problemas:

- **Privacidade:** a OpenAI recebe a ordem de não guardar a edição (`store: false`).
- **Sem cobrança dupla:** só um processo consegue passar um pedido de `pendente` para `gerando`, mesmo que a fila entregue duas vezes.
- **Sem pedido preso:** depois de 5 minutos em `gerando`, o pedido vira `erro`, com botão para tentar de novo.
- **Sem perda de qualidade em cascata:** cada ajuste envia a versão escolhida e também a foto original como referência.
- **Fidelidade ao cômodo:** toda instrução pede para manter paredes, janelas, portas e proporções.

### Conversa e estilos

- A IA vê a foto escolhida, relê as 10 últimas perguntas sobre ela e conhece os estilos salvos.
- As ideias formam um conjunto: combinam entre si, e cada uma mexe em uma parte do cômodo. Ela marca as que quiser, e "Ver como fica" cria uma imagem com todas.
- O pedido completo vai para a IA; nas telas aparece só o resumo, com os títulos das ideias.
- Quatro estilos já vêm prontos: Aconchegante, Industrial, Claro e leve e Natural. Ao personalizar um deles, o dela aparece no lugar.
- A pergunta é gravada antes da resposta: se o celular desconectar, a resposta aparece na volta.
- Um estilo pode nascer de uma versão de que ela gostou, com nome e descrição sugeridos pela IA.
- O pedido guarda uma cópia do estilo usado, para não mudar se ele for editado ou excluído.

### Ditado

- Funciona ao pedir uma mudança, ao descrever um estilo e na conversa. O texto aparece no campo enquanto ela fala, cerca de 1 segundo atrás da voz, e ela confere antes de enviar.
- O celular manda o som direto para a OpenAI, com uma chave temporária criada pelo servidor. A chave da conta nunca sai do servidor.
- O celular também grava a fala. Se a conexão ao vivo falhar, a gravação é transcrita no fim; se a internet cair, ela fica guardada na tela para tentar de novo.
- Cada ditado tem até 1 minuto.
- Enquanto ninguém fala, nenhum som sai do celular.
- Os filtros de eco e de ruído do navegador ficam desligados: nos testes, eles trocavam palavras.
- O app não guarda o áudio. A OpenAI não o usa para treino, mas ao vivo pode retê-lo por até 30 dias para detectar abuso, a mesma regra das fotos e da conversa. Na gravação de reserva, não há retenção.

### Página pública

- A sala de exemplo aparece com os quatro estilos prontos, sempre com a etiqueta "Sala de exemplo". As telas são do app real.
- O link do portfólio só aparece com `ENDERECO_DO_PORTFOLIO` preenchido no `.env`.
- O contato chega por e-mail, só em texto, e responder fala direto com a pessoa. Tem campo armadilha e limite de 20 mensagens por hora, contado na memória do servidor.
- Buscadores não indexam o app nem a tela de entrar.

### Instalação

- O botão de instalar aparece em Conta, no Chrome do Android e do computador. No iPhone, a instalação é pelo menu Compartilhar do Safari.
- O service worker só mostra a página "Sem internet". Fotos e dados não ficam guardados no aparelho.

### Login

O servidor confere a lista de e-mails antes de enviar o código e em cada geração. Para um e-mail fora da lista, a tela mostra a mesma mensagem, sem revelar quem tem acesso. O código expira, tem limite de tentativas, e a sessão é longa.

### Páginas

| Rota | Acesso | Conteúdo |
|---|---|---|
| `/` | Pública | Sala que muda com os tecidos, como funciona, por que existe, contato e portfólio |
| `/contato` | Pública | Endereço curto que leva ao formulário da página inicial |
| `/entrar` | Pública | E-mail e código |
| `/app` | Restrita | Lista de ambientes; é onde o PWA instalado abre |
| `/app/ambientes/:id` | Restrita | Fotos e versões favoritas |
| `/app/ambientes/:id/fotos/:foto` | Restrita | A foto e as versões: pedir mudança ou ideias, antes e depois, ajuste, favoritar, baixar e compartilhar |
| `/app/ambientes/:id/versoes/:versao` | Restrita | Endereço antigo, que leva à versão na tela da foto |
| `/app/ambientes/:id/conversa` | Restrita | Endereço antigo, que leva às ideias na tela da foto |
| `/app/estilos` | Restrita | Estilos prontos e salvos |

Todo pedido ao servidor é registrado, e o celular relata o que falhou antes de chegar a ele. O formato está no `README.md`.

A página pública não consulta o banco, para que visitas não acordem o Neon.

### Dados

| Tabela | Guarda |
|---|---|
| Tabelas do Better Auth | Usuários, sessões e códigos |
| `ambientes` | Nome do cômodo e dono |
| `imagens` | Original ou gerada, arquivo no bucket, favorita e a imagem que a originou |
| `geracoes` | Pedido, resumo, imagem de base, estilo, status, erro, horários e custo estimado |
| `consumo_mensal` | Imagens, mensagens e ditados de cada pessoa por mês |
| `mensagens` | Pergunta, resposta e ideias, ligadas ao ambiente e à foto vista |
| `estilos` | Nome e descrição do estilo |

Cada pessoa vê somente os próprios ambientes.

## 4. Custos previstos

| Item | Valor de referência |
|---|---|
| GPT-Image-2.6 flare, qualidade média | US$ 0,053 a 0,054 por imagem, já com a foto enviada (medido) |
| 300 imagens por mês | Até cerca de US$ 16 |
| Conversa com o `gpt-6.1-terra` | Cerca de US$ 0,002 por mensagem (medido) |
| 500 mensagens por mês | Cerca de US$ 1 |
| Ditado ao vivo | US$ 0,017 por minuto; um de 24 segundos custa US$ 0,007 |
| Ditado pela gravação de reserva | US$ 0,0045 por minuto |
| 500 ditados por mês | Até US$ 8,50, se todos durarem 1 minuto |
| Neon grátis | 5 GB de arquivos, 1 GB de banco e 5 GB de tráfego por mês |
| Neon pago, se precisar | US$ 0,023 por GB de arquivos por mês |

Cada pedido cria 1 imagem. Os limites mensais por pessoa ficam em variáveis de ambiente. Os custos do Cloud Run e do Resend serão medidos na Fase 6.

## 5. Plano de desenvolvimento

Cada fase termina com algo que funciona e pode ser testado.

### Fase 1: base e login

- Criar o projeto com TanStack Start, Bun, TypeScript e Tailwind
- Instalar o Impeccable só neste projeto e revisar o hook que ele adiciona
- Conectar uma branch de desenvolvimento do Neon e criar as tabelas de login
- Implementar o login por código, com Resend e lista de e-mails
- Criar o `.env.example` e garantir que o `.env` fique fora do Git

**Pronta quando:** um e-mail autorizado entra com o código recebido, e um não autorizado não recebe nada.

### Fase 2: ambientes e fotos

- Definir a direção visual com o Impeccable, pensando em letras grandes e poucos botões
- Criar, renomear e excluir ambientes
- Tirar ou escolher foto, reduzir no celular e enviar para o bucket privado

**Pronta quando:** uma foto tirada no celular aparece no ambiente certo, e outro usuário não consegue abri-la.

### Fase 3: geração, ajustes e comparação

- Testar com fotos reais as variantes do GPT-Image-2.6 e escolher modelo e qualidade
- Implementar pedidos, status, tentativa de novo e limite mensal
- Implementar ajustes, antes e depois, favoritos, download e compartilhamento

**Pronta quando:** ela pede uma mudança, bloqueia o celular, volta e encontra o resultado.

Ao fim desta fase, o app já resolve o problema principal. É o melhor momento para ela testar, antes de seguir.

### Fase 4: conversa e estilos

- Conversa por ambiente, com a IA vendo a foto
- Transformar uma ideia da conversa em pedido de imagem
- Salvar e aplicar estilos, com quatro já prontos
- Marcar várias ideias e ver todas em uma imagem
- Ditar em vez de escrever

**Pronta quando:** ela pede ideias, escolhe uma e gera a imagem sem reescrever o pedido.

### Fase 5: página pública e instalação

- Página inicial, contato e link do portfólio, com o Impeccable
- Manifesto, ícones e service worker mínimo
- Revisão de acessibilidade, celular e computador

**Pronta quando:** o visitante entende a ideia e consegue enviar um contato que chega ao seu e-mail.

### Fase 6: publicação no GCP

- Contêiner com Bun no Cloud Run, em `us-central1`, com servidor próprio para arquivos compactados e cache
- Criação de imagens pelo Cloud Tasks
- Cloud Build ligado ao GitHub, com testes, migração e publicação a cada `release/x.y.z`
- Conta `meucanto-sa` e um segredo só
- Branch do Neon separada para o app publicado
- Limite de tentativas de login por pessoa, mesmo atrás do proxy do Google
- Domínio `meucanto.caldasdev.com.br`, mapeado depois da primeira publicação
- Instalação do PWA testada no celular dela

O passo a passo está em [publicacao.md](publicacao.md). O Grafana fica para depois: os registros já saem no formato do Cloud Logging.

**Pronta quando:** ela abre o app instalado no celular, pelo domínio final, e cria uma imagem.

## 6. Riscos

| Risco | O que fazer |
|---|---|
| A IA muda janelas, proporções ou móveis que deviam ficar | Instrução fixa, foto original como referência e teste na Fase 3 |
| Gasto acima do esperado | Lista de e-mails, limite mensal no app e acompanhamento no painel da OpenAI |
| TanStack Start recente | Fixar versões e manter regras de negócio fora do framework |
| Instalação do PWA e microfone exigem HTTPS | Em casa, `bun run dev:https`, como explica o `README.md`; validar a instalação na Fase 6 |
| Fotos do interior da casa são privadas | Bucket privado, fotos servidas pelo app só com login e remoção da localização |

## 7. O que preciso de você

**Para validar as Fases 1 e 2**

- [x] Aceitar ou mudar as propostas da seção 2
- [x] Criar o projeto no Neon, em Ohio, com um bucket privado chamado `fotos`
- [x] Preencher o `.env` a partir do `.env.example` e rodar `bun run db:migrar` e `bun run fotos:conferir`

**Para validar a Fase 3**

- [x] Chave da OpenAI no `.env` e `bun run db:migrar`, que cria as tabelas da Fase 3
- [x] Fotos reais em `fotos-de-teste/` e `bun run imagens:comparar` (feito com 3 fotos)
- [ ] Limite mensal de imagens; sugiro 300 por pessoa

**Para validar a Fase 4**

- [x] `bun run db:migrar`, que cria as colunas do ditado e do resumo
- [x] Conversa, ideias em uma imagem só e estilo guardado, no app com serviços reais
- [x] Ditado com o texto ao vivo, no app com serviços reais
- [ ] Botão de compartilhar no celular, em `https`

**Para concluir a Fase 5**

- [x] E-mail que recebe os contatos
- [x] Imagens da página pública: sala fictícia
- [x] Endereço do portfólio, no `cloudbuild.yaml`
- [ ] Enviar um contato pela página e conferir se chega ao e-mail

**Para concluir a Fase 6**

- [x] Seguir o [passo a passo](publicacao.md), do item 1 ao 6
- [x] Mapear o domínio e publicar de novo com ele
- [ ] Instalar no celular dela

O celular dela é Android, então os testes começam pelo Chrome do Android.

## 8. Fontes

- [Neon: planos](https://neon.com/docs/introduction/plans.md), [regiões do storage](https://neon.com/docs/storage/overview) e [compatibilidade com S3](https://neon.com/docs/storage/s3-compatibility)
- [TanStack Start 1.0](https://tanstack.com/blog/tanstack-start-1-0) e [hospedagem com Bun](https://tanstack.com/start/latest/docs/framework/react/guide/hosting)
- [OpenAI: geração e custo de imagens](https://developers.openai.com/api/docs/guides/image-generation.md), [fala para texto](https://developers.openai.com/api/docs/guides/speech-to-text.md), [fala ao vivo](https://developers.openai.com/api/docs/guides/realtime-transcription.md), [preços](https://developers.openai.com/api/docs/pricing.md) e [uso dos dados](https://developers.openai.com/api/docs/guides/your-data.md)
- [Relato sobre pg-boss e suspensão do Neon](https://dev.to/twio_ai/from-pg-boss-to-cloud-tasks-fixing-queue-bursts-and-db-connection-failures-on-serverless-ii5)
- [Impeccable](https://github.com/pbakaus/impeccable)

Preços e limites consultados em 29 e 30/12/2026.
