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
  canto: "6px"
spacing:
  lista: "14px"
  borda: "16px"
components:
  botao-principal:
    backgroundColor: "{colors.mostarda}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.canto}"
    height: "60px"
  botao-principal-hover:
    backgroundColor: "{colors.mostarda-clara}"
  botao-secundario:
    textColor: "{colors.linha}"
    rounded: "{rounded.canto}"
    height: "60px"
  botao-excluir:
    textColor: "{colors.aviso}"
    rounded: "{rounded.canto}"
    height: "60px"
  campo:
    backgroundColor: "{colors.linha}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.canto}"
    height: "60px"
  cartao:
    backgroundColor: "{colors.feltro}"
    textColor: "{colors.linha}"
    rounded: "{rounded.canto}"
---

# Design System: Meu Canto

## Overview

**Creative North Star: "O mostruário de tecidos"**

Cada ambiente é reconhecido pela sua amostra, como as que se leva para casa antes de reformar o sofá. O fundo verde-garrafa deixa as fotos e os tecidos em primeiro plano.

**Key Characteristics:**
- Uma ação principal por tela, fixa embaixo
- A foto ocupa a largura toda; a interface fica em volta
- O estado de cada envio está sempre à vista

## Colors

Verdes de feltro, texto claro e uma única cor de ação.

### Primary
- **Mostarda** (#e9b13b): só no botão principal, no foco e na seleção de texto.

### Neutral
- **Garrafa** (#24463f): fundo de todas as telas.
- **Feltro** (#315a51) e **Feltro claro** (#396559): cartões e o estado sob o cursor.
- **Linha** (#f4f6ee) e **Linha suave** (#d5e3da): texto principal e secundário.
- **Tinta** (#1c2f2a): texto sobre mostarda e dentro dos campos.
- **Aviso** (#ffc9bb): erros e ações de excluir.

### Named Rules
**The Tecido Rule.** As cores vivas pertencem aos tecidos e às fotos, nunca aos controles.

## Typography

**Display Font:** Bree Serif. **Body Font:** Cabin. As duas ficam em `public/fontes`.

### Hierarchy
- **Display** (400, de 2.5rem a 4.25rem, 1.1): só na página pública, na abertura e na história do projeto.
- **Section** (400, 2.75rem, 1.1): títulos de seção da página pública no computador; no celular, valem 2.125rem.
- **Headline** (400, 2.125rem, 1.1): título da tela.
- **Title** (400, 1.625rem, 1.1): nome do ambiente nos cartões.
- **Body** (400, 1.125rem, 1.5): textos. Perguntas e instruções usam 1.25rem.
- **Label** (400, 1.0625rem): contagem e data. É o menor tamanho permitido.

## Layout

Uma coluna no celular, com 16px nas laterais e 14px entre cartões. Duas colunas a partir de 640px e três a partir de 1024px. Formulários ficam em até 576px de largura; listas, em até 1024px.

## Elevation & Depth

Sem sombras. A profundidade vem dos três tons de verde.

## Shapes

Cantos de 6px em tudo. A borda em zigue-zague é exclusiva dos tecidos e das telas recortadas da página pública.

## Components

### Buttons
Altura de 60px e texto de 1.25rem. Principal em mostarda; secundário e excluir só com contorno de 2px. Desativado fica com 60% de opacidade.

### Inputs / Fields
Fundo claro, texto escuro, rótulo sempre visível acima e erro logo abaixo, em Aviso.

### Cards
Foto na proporção 19:10, amostra de 70px, nome e contagem. O cartão inteiro é o link.

### Amostra e faixa de envio
Seis tecidos que diferem na trama, e não só na cor. Durante o envio, o tecido do ambiente se desenrola na faixa de 36px abaixo da foto. Enquanto a imagem é criada, sem fim previsto, o tecido corre pela faixa.

### Antes e depois
Uma foto por vez. No canto de baixo, um botão de 56px em Linha, com duas setas em arco, alterna entre "Ver antes" e "Ver depois". No canto de cima, a etiqueta diz qual das duas está à mostra.

### Conversa
A pergunta fica à direita, em Linha com texto em Tinta. A resposta é texto corrido, sem balão. As ideias são cartões de marcar, com título e pedido; o marcado fica em Linha com texto em Tinta. Abaixo do conjunto, um só botão secundário, "Ver como fica". O único botão em mostarda é "Falar" com o campo vazio e "Enviar" com ele escrito.

### Ditado
O texto cresce no próprio campo enquanto a pessoa fala, e o campo só aceita digitação depois. Um painel em Feltro toma o lugar do botão de falar. A faixa de 36px mostra o tecido do ambiente, que se estica com o volume da voz e corre enquanto a fala vira texto. Durante o ditado, "Terminei" é a única ação em mostarda.

### Opções
Botões de 48px em Feltro para sugestões e estilos. O escolhido fica em Linha com texto em Tinta, e a descrição do estilo aparece abaixo.

### Pedido
Cartão em Feltro com o texto do pedido, o andamento ou o erro e a imagem na largura toda. O coração marca a favorita.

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
- **Don't** abrir janelas sobrepostas para tarefas simples.
