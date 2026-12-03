# Identidade e movimento

Conta a Dois usa a identidade Em comum na entrada e na aplicação. Rethink Sans é a tipografia da interface. Os montantes usam números tabulares.

Na entrada, «A conta da vossa casa» acompanha dois recibos que convergem na conta conjunta junto ao retrato do casal. A sequência termina no saldo previsto. A versão reduzida apresenta o resultado diretamente.

O ecrã de entrada usa uma cápsula metálica cujo contorno se deforma. O metal estica no centro, separa-se em duas formas e dá lugar à ação disponível neste navegador. Com movimento reduzido, a ação aparece imediatamente. A divisão da cápsula foi inspirada no [vídeo de Settigation](https://www.tiktok.com/@settigation/video/7686206911854775570).

## Identidade Em comum

O símbolo de dois elos e a paleta espresso, marfim e champanhe compõem a identidade. A entrada associa o retrato em pixel art aos rendimentos, despesas e saldo da casa. No login, o retrato vê-se de corpo inteiro no painel esquerdo em computador e aparece em formato compacto no telemóvel. O painel de acesso usa marfim e o botão usa champanhe.

### Movimento de entrada

- Ao escolher «Entrar» na landing, o retrato e a assinatura acompanham a troca para o login. A transição dura 430 ms. Navegadores com movimento reduzido mantêm a navegação imediata.
- Na entrada, as moedas chegam ao símbolo da casa entre 1,64 e 1,81 s. As trajetórias ajustam-se à posição do símbolo quando a janela muda. A barra de entradas e despesas começa aos 1,81 s e o saldo previsto aparece aos 2,47 s. Um anel breve acompanha o visto de confirmação. O último efeito termina aos 3,49 s.
- No login, carregar em «Entrar» comprime e separa a cápsula. Aos 333 ms, o ponto de separação emite um reflexo que se dissipa. O estado da casa e a ação disponível assentam em sequência até aos 727 ms. Os botões usam o percurso normal para abrir ou criar uma casa.
- O modo reduzido apresenta imediatamente o estado final de cada sequência. A pré-visualização usa os mesmos componentes e permite repetir, pausar, ajustar a velocidade, percorrer a linha do tempo e alternar os realces. [Pré-visualização de movimento](http://127.0.0.1:5178/previews/entrada-motion/)

[Catálogo de componentes e estudos da dashboard](docs/Identity/README.md).

## Aplicação e dashboard Saldo · Espresso

Na aplicação, o fundo espresso separa a navegação e as superfícies de leitura. Marfim é a cor dos dados. Champanhe assinala ações, foco e seleção. Sucesso e atraso têm cor e texto próprios. O cartão premium mantém a sua superfície azul.

A visão geral reúne o saldo previsto, o disponível, as despesas por pagar e os totais de entradas e despesas. Os atalhos levam aos rendimentos, despesas, fluxo de caixa e poupança. No telemóvel, o resumo usa uma coluna.

O gráfico do fluxo de caixa acumula a variação por dia e acompanha os filtros da lista e da exportação CSV. O registo de despesas permite filtrar, abrir o detalhe e registar saídas.

Botões, seletores, formulários, modais, tabelas, feedback e montantes reutilizam a biblioteca Em comum. As contagens apresentam o total aos leitores de ecrã desde o início. O seletor em Definições guarda a preferência de animação. [Contratos e catálogo interativo](docs/Identity/README.md)

## Revisão transversal com fix-ai-slop

Aplicada à landing, às nove áreas da aplicação e aos formulários. A revisão consolidou a hierarquia, as ações dos fluxos financeiros e o cartão premium azul. O tratamento visual atual segue a identidade Espresso.

- Títulos, ações, confirmações e estados vazios usam os termos de cada fluxo. Os estudos de movimento e a demonstração pertencem ao ambiente de desenvolvimento.
- A navegação organiza as áreas em Finanças e Casa e objetivos. A pesquisa está disponível nas áreas com registos.
- A pesquisa abre uma faixa no cabeçalho com o nome do que se pode pesquisar nessa área. A seleção do mês e a ação principal partilham a linha de controlos quando há espaço.
- Os estados vazios usam a margem interna dos painéis. O Fluxo de caixa apresenta os filtros e o estado vazio quando a seleção ainda não tem movimentos.
- O fluxo usa os mesmos filtros no gráfico, na lista e na exportação CSV. O rácio de custos da casa depende dos rendimentos do mês.
- Em Cartões, cada cartão abre a fatura correspondente. O limite inclui as prestações futuras por pagar.
- Estados vazios alinhados com o conteúdo, sem ícones decorativos repetidos. Nomes longos têm quebra ou truncagem localizada; valores conservam o montante exato. Tabelas mantêm scroll próprio no telefone.

Implementação em `src/CardPreview.tsx` e `src/refinement.css`, com ajustes nas vistas, componentes e landing. A [galeria do projeto](README.md#galeria) mostra a interface atual com dados fictícios.
