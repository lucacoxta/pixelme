# PixelMe · Gerador de avatar em pixel art

Transforme uma foto em um avatar em pixel art, direto no navegador. A foto **não é enviada para lugar nenhum**: todo o processamento acontece no seu computador, com a Canvas API.

**[Visitar ↗](https://lucacoxta.github.io/pixelme/)**

![PixelMe](preview.jpg)

## Visual

Inspirado em jogos de 8 e 16 bits: janelas no estilo de caixas de diálogo de RPG, fonte pixelada, tela com linhas de CRT, cursor ▶ nas opções escolhidas e botões que afundam ao apertar.

## Funcionalidades

- Envio por clique ou arrastar e soltar, com foto de exemplo para testar
- Recorte quadrado com arrastar e zoom (slider ou rodinha do mouse)
- 6 resoluções: de 16×16 a 64×64
- Paletas: cores tiradas da própria foto (k-means), PICO-8, Game Boy, Neon, Sépia e preto e branco
- Remoção de fundo por similaridade de cor, com sensibilidade ajustável, fundo em cor sólida ou transparente e contorno preto
- Ajustes de brilho, contraste e saturação, pontilhado (Floyd–Steinberg) e grade de pixels
- Botão "segure para comparar" com a foto original
- Download em PNG de 256, 512 ou 1024 px e cópia para a área de transferência

## Como funciona

1. O recorte é reduzido para N×N fazendo a média de blocos 4×4, o que deixa os pixels mais limpos.
2. Brilho, contraste e saturação são aplicados em cada pixel.
3. O fundo é detectado a partir das bordas, com preenchimento por inundação sobre uma versão suavizada da imagem.
4. As cores são reduzidas para a paleta escolhida usando a distância "redmean", mais próxima da percepção humana.

## Tecnologias

HTML, CSS e JavaScript puro, com Canvas API. Sem bibliotecas.

## Como rodar

```bash
git clone https://github.com/lucacoxta/pixelme.git
```

Depois, abra o `index.html` no navegador. Para usar a foto de exemplo, rode um servidor local (por exemplo, `npx serve`), porque o navegador bloqueia a leitura de imagens abertas direto do disco.

## Autor

**Lucas da Costa Ferreira** · [Portfólio](https://lucacoxta.github.io)
