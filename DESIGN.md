---
name: Meu Canto
description: Cada ambiente da casa reconhecido pela sua amostra de tecido
colors:
  garrafa: "#24463f"
  feltro: "#315a51"
  feltro-claro: "#396559"
  linha: "#f4f6ee"
  linha-suave: "#d5e3da"
  mostarda: "#e9b13b"
  mostarda-clara: "#f5c55a"
  tinta: "#1c2f2a"
  tinta-funda: "#13211d"
  aviso: "#ffc9bb"
typography:
  display:
    fontFamily: "Bree Serif, Georgia, serif"
    fontSize: "clamp(2.5rem, 4.3vw, 4.25rem)"
    fontWeight: 400
    lineHeight: 1.1
  section:
    fontFamily: "Bree Serif, Georgia, serif"
    fontSize: "2.75rem"
    fontWeight: 400
    lineHeight: 1.1
  headline:
    fontFamily: "Bree Serif, Georgia, serif"
    fontSize: "2.125rem"
    fontWeight: 400
    lineHeight: 1.1
  title:
    fontFamily: "Bree Serif, Georgia, serif"
    fontSize: "1.625rem"
    fontWeight: 400
    lineHeight: 1.1
  body:
    fontFamily: "Cabin, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Cabin, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  nenhum: "0"
spacing:
  lista: "28px"
  emenda: "2px"
  dente: "13px"
  borda: "16px"
components:
  botao-principal:
    backgroundColor: "{colors.mostarda}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.nenhum}"
    height: "52px"
  botao-principal-hover:
    backgroundColor: "{colors.mostarda-clara}"
  botao-claro:
    backgroundColor: "{colors.linha}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.nenhum}"
    height: "52px"
  botao-secundario:
    textColor: "{colors.linha}"
    height: "52px"
  botao-excluir:
    textColor: "{colors.aviso}"
    height: "52px"
  opcao:
    backgroundColor: "{colors.feltro}"
    textColor: "{colors.linha}"
    rounded: "{rounded.nenhum}"
    height: "48px"
  campo:
    backgroundColor: "{colors.linha}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.nenhum}"
    height: "56px"
---

# Design System: Meu Canto

## Overview

**Creative North Star: "O mostruário de tecidos"**

Cada ambiente é reconhecido pela sua amostra, como as que se leva para casa antes de reformar o sofá. O fundo verde-garrafa deixa as fotos e os tecidos em primeiro plano.

**Key Characteristics:**
- Uma ação principal por tela, fixa embaixo no celular
- A ação principal é um retalho de tecido; as outras são ícone e nome, sem caixa
- As versões são amostras: ficam penduradas embaixo da foto, e a escolhida é a mais comprida
- A foto ocupa a largura toda; a interface fica em volta
- O estado de cada envio está sempre à vista

## Colors

Verdes de feltro, texto claro e uma única cor de ação.

### Primary
- **Mostarda** (#e9b13b): só no botão principal, no foco e na seleção de texto.

### Neutral
- **Garrafa** (#24463f): fundo de todas as telas.
- **Feltro** (#315a51) e **Feltro claro** (#396559): painéis, opções e o estado delas sob o cursor.
- **Linha** (#f4f6ee) e **Linha suave** (#d5e3da): texto principal e secundário.
- **Tinta** (#1c2f2a): texto sobre mostarda e dentro dos campos, e fundo das etiquetas sobre fotos. **Tinta funda** (#13211d) é o fundo da foto ampliada.
- **Aviso** (#ffc9bb): erros e ações de excluir.

### Named Rules
**The Tecido Rule.** As cores vivas pertencem aos tecidos e às fotos, nunca aos controles.

## Typography

**Display Font:** Bree Serif. **Body Font:** Cabin. As duas ficam em `public/fontes`.

### Hierarchy
- **Display** (400, de 2.5rem a 4.25rem, 1.1): só na página pública, na abertura e na história do projeto.
- **Section** (400, 2.75rem, 1.1): títulos de seção da página pública no computador; no celular, valem 2.125rem.
- **Headline** (400, 2.125rem, 1.1): título da tela.
- **Title** (400, 1.625rem, 1.1): nome do ambiente na lista.
- **Body** (400, 1.125rem, 1.5): textos. Perguntas e instruções usam 1.25rem.
- **Label** (400, 1.0625rem): contagem e data. É o menor tamanho permitido.

## Layout

Uma coluna no celular, com 16px nas laterais e 28px entre ambientes. Duas colunas a partir de 640px e três a partir de 1024px. Formulários e listas de texto ficam em até 576px de largura; galerias, em até 1024px; telas em que a foto divide o espaço, em até 1280px.

No celular, a foto do ambiente vai de uma borda à outra, e as ações ficam fixas embaixo: a principal à esquerda e a segunda à direita. A partir de 640px, vêm logo depois do conteúdo. Ideias vizinhas ficam separadas por uma emenda de 2px; fotos, por 4px.

**A foto manda no espaço.** Onde há uma foto e algo a fazer com ela, a foto fica à esquerda, do tamanho que a altura da janela permitir, e a tarefa ao lado, em 416px. Em uma janela de 900px de altura, nada disso rola. No celular, a foto vem primeiro e ocupa até 60% da altura.

## Elevation & Depth

Sem sombras. A profundidade vem dos tons de verde: Feltro é painel e opção.

## Shapes

Cantos retos em campos, fotos, etiquetas e pontas dos ícones. Tecido se corta, não se arredonda. A borda em zigue-zague é de tudo o que é tecido: amostras, panos, telas recortadas da página pública, botão principal e opções. Nos botões, os dentes têm 13px e ficam só nas pontas.

## Components

### Buttons
O botão tem o tamanho do texto, nunca o da tela, com 52px de altura e texto de 1.125rem. Desativado fica com 60% de opacidade.

- **Principal:** um retalho em Mostarda, de cor lisa e com as pontas picotadas. Um por tela.
- **Claro:** o mesmo retalho em Linha, para uma segunda ação de peso, como "Ver como fica".
- **Secundário:** ícone e nome, sem caixa e sem sublinhado. O fundo em Feltro claro só aparece sob o cursor.
- **Excluir:** igual ao secundário, em Aviso.
- **Na foto:** em Linha, preso no canto, com só a ponta de dentro picotada.

O fundo do retalho fica em `::before`, porque a máscara cortaria também o contorno do foco.

### Inputs / Fields
Fundo claro, texto escuro, rótulo sempre visível acima e erro logo abaixo, em Aviso.

### Ambiente na lista
Sem cartão. Foto na proporção 19:10, amostra de 88px sobre a borda de baixo dela, nome e contagem. Sem foto, o próprio tecido é a capa. O conjunto inteiro é o link.

### Foto e versões
Uma tela só. Uma imagem grande por vez, e embaixo dela a foto original e as versões, penduradas como amostras de 112px, com a escolhida mais comprida e as outras escurecidas. O pedido é o título da versão escolhida e aparece uma vez. As ações vêm logo abaixo dele, com "Excluir" no fim, e depois o campo para pedir um ajuste. Um pedido em andamento é uma amostra do tecido do ambiente, correndo; pronta, a versão desce pela foto como na página pública.

### Fotos do ambiente
Inteiras, sem corte, em linhas da mesma altura. As favoritas ficam penduradas em uma linha acima delas, que rola para o lado.

### Entrada
Os seis tecidos ficam pendurados em alturas diferentes. Na hora do código, eles se recolhem, e cada número digitado solta um até embaixo.

### Instalação
O botão fica sempre na Conta, até o app ser instalado. Quando o navegador não abre o convite, o caminho aparece logo abaixo dele.

### Estilos
Lista com linhas de 2px em Feltro, nome, duas linhas de descrição e a seta. O texto inteiro aparece ao abrir. O grupo diz uma vez se os estilos são da pessoa ou já vêm prontos.

### Amostra e faixa de envio
Seis tecidos que diferem na trama, e não só na cor. Durante o envio, o tecido do ambiente se desenrola na faixa de 36px abaixo da foto. Enquanto a imagem é criada, sem fim previsto, o tecido corre pela faixa.

### Antes e depois
Uma foto por vez. No canto de baixo, o botão da foto, com duas setas em arco, alterna entre "Ver antes" e "Ver depois". A etiqueta "Antes" só aparece sobre a foto original.

### Foto ampliada
Tocar na foto, ou em "Ampliar" no canto de cima à direita, abre só ela na tela inteira, sobre Tinta funda. Ficam "Fechar" e, no antes e depois, a troca; um toque na foto esconde os dois. Com o celular em pé, a foto deitada gira para ocupar a tela.

### Ideias
São de cada foto, e não do ambiente. Na tela da foto original, duas abas em Bree Serif dividem o lado direito: "Pedir mudança" e "Ideias", com um traço em Linha sob a que está aberta.

Seis assuntos ficam sempre à vista e no mesmo lugar, como amostras de feltro. O já respondido ganha um sinal de certo, e tocar nele mostra a resposta guardada, sem perguntar de novo. As perguntas da própria pessoa entram depois deles. Aparece uma resposta por vez: a pergunta como título, o texto e a lista de ideias de marcar; a marcada fica em Linha com texto em Tinta. Abaixo do conjunto, um só botão claro, "Ver como fica", que pendura a versão nova na mesma tela.

No celular, a foto diminui nesta aba e as versões esperam na outra.

### Ditado
O texto cresce no próprio campo enquanto a pessoa fala, e o campo só aceita digitação depois. Um painel em Feltro aparece logo abaixo, e "Falar" some até o fim. A faixa de 36px mostra o tecido do ambiente, que se estica com o volume da voz e corre enquanto a fala vira texto. Durante o ditado, "Terminei" é a única ação em mostarda.

### Opções
Amostras de feltro de 48px para sugestões e estilos. O escolhido fica em Linha com texto em Tinta, e a descrição do estilo aparece abaixo.

### Pedir mudança
O rótulo e "Falar" dividem a linha acima do campo. Depois vêm os estilos e a ação principal. Várias ideias juntas são escritas como uma frase, nunca com sinais de mais.

### Página pública
A sala de exemplo ocupa a primeira tela, com quatro panos pendurados. O escolhido fica mais comprido, com a etiqueta em Linha. Ao trocar, uma faixa do pano desce pela foto e deixa a sala vestida; com movimento reduzido, a foto só troca. O mesmo pano acompanha a página até o contato. As telas do app aparecem recortadas em zigue-zague, como amostras. Toda foto que não é real leva a etiqueta "Sala de exemplo".

## Do's and Don'ts

### Do:
- **Do** acompanhar todo ícone com o seu nome.
- **Do** pedir confirmação de exclusão no próprio lugar, com "Manter" primeiro.
- **Do** dizer nos erros o que houve e o que fazer.

### Don't:
- **Don't** usar mostarda em mais de uma ação por tela.
- **Don't** usar termos de IA ou de sistema nos textos.
- **Don't** arredondar cantos, esticar botão até a largura da tela ou usar botão só com contorno.
- **Don't** dar caixa a uma ação secundária.
- **Don't** empilhar versões em tamanho grande nem pôr barra de título em cada uma.
- **Don't** cortar as fotos da pessoa para caberem em uma grade.
- **Don't** explicar em duas frases o que o título já diz.
- **Don't** abrir janelas sobrepostas para tarefas simples. A foto ampliada é a exceção.
