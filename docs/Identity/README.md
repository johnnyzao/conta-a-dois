# Identidade Em comum

A identidade Em comum usa Espresso (`#191613`), Marfim (`#F7F2E9`) e Champanhe (`#E5BB7D`). Espresso é a superfície da aplicação e a escolha inicial do catálogo. Marfim serve de variante no catálogo e no painel de entrada.

O catálogo e as pré-visualizações estão disponíveis no servidor de desenvolvimento.

- [Biblioteca de componentes](http://127.0.0.1:5178/previews/identidade/)
- [Visão geral da aplicação com dados de demonstração](http://127.0.0.1:5178/#app/demo)
- [Saldo · Espresso com movimento](http://127.0.0.1:5178/previews/identidade/?vista=em-comum)
- [Saldo em primeiro](http://127.0.0.1:5178/previews/identidade/?vista=saldo)
- [Agenda da casa](http://127.0.0.1:5178/previews/identidade/?vista=agenda)
- [Movimento da entrada](http://127.0.0.1:5178/previews/entrada-motion/)

## Componentes aprovados

A biblioteca Em comum serve os ecrãs da aplicação, o catálogo e o estudo Saldo · Espresso. [Inventário e integração](componentes/README.md)

## Movimento dos componentes e da dashboard

A visão geral reúne saldo previsto, saldo disponível, despesas por pagar e totais mensais de entradas e despesas. Os atalhos abrem os registos detalhados. Em ecrãs estreitos, os blocos aparecem numa coluna.

O saldo conta de zero até ao valor final em 750 ms. Os restantes montantes contam em 550 ms, com um atraso por painel na entrada. Os indicadores preenchem entre 100 e 610 ms. Ao trocar o mês ou a perspetiva, os montantes que mudam contam até aos novos valores calculados.

O movimento partilhado vive em [src/components/motion.css](../../src/components/motion.css) e é ativado pela superfície com `data-ec-motion="full"`. Testa a abertura de «Categoria», a seleção dos controlos, os separadores, a paginação e o realce de uma linha da tabela com o rato ou o foco. A confirmação dá um realce breve ao visto. O brilho do carregamento faz uma passagem em 740 ms. A contagem é visual e os leitores de ecrã recebem o montante final.

A barra da preview controla as animações da superfície que está montada. Se estiver em movimento reduzido, «Ver animação» ativa e reproduz os efeitos nessa preview. Para inspecionar um estado do catálogo, usa «Mostrar confirmação» ou «Mostrar carregamento» e carrega em «Repetir». Podes pausar, arrastar a linha do tempo, ajustar a velocidade e alternar os realces.

Em Definições, «Animações da interface» guarda a preferência de movimento. As animações estão ativas por defeito e, ao desativá-las, os totais aparecem imediatamente.

O botão do menu usa a proposta **Onda**. Os elos separam-se ao expandir o menu e encaixam ao recolhê-lo. O pulso parte da união, com um pequeno desfasamento entre os elos. Com movimento reduzido, o símbolo muda de estado imediatamente. [Preview dos elos](../../previews/elos-do-menu/index.html)
