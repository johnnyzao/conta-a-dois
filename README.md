<div align="center">

<img src="docs/images/capa.svg" alt="Em comum. Conta a Dois. Dois elos, uma conta." width="100%" />

# Conta a Dois

**A conta da vossa casa, do saldo de hoje aos planos do próximo mês.**

Uma aplicação local para duas pessoas acompanharem a conta conjunta em euros.
Regista rendimentos e despesas e vê o que já entrou, o que falta pagar e quanto ficará no fim do mês.

[💶 Experimentar](#experimentar) · [📸 Galeria](#galeria) · [📱 Android e iOS](#android-e-ios) · [🎨 Identidade](DESIGN.md)

</div>

## Galeria

Capturas da aplicação web com dados fictícios, num perfil de navegador isolado.

[![Visão geral com saldo previsto, saldo disponível, despesas pendentes e totais mensais](docs/images/visao-geral.webp)](docs/images/visao-geral.webp)

*Visão geral. Compara o dinheiro disponível hoje com o saldo previsto para o fim do mês.*

| Fluxo de caixa | Cartões no telemóvel |
| :---: | :---: |
| [![Fluxo de caixa com gráfico acumulado e lista de movimentos](docs/images/fluxo-de-caixa.webp)](docs/images/fluxo-de-caixa.webp) | [<img src="docs/images/cartoes-mobile.webp" alt="Cartões no telemóvel com o limite disponível" width="220" />](docs/images/cartoes-mobile.webp) |
| Os filtros aplicam-se ao gráfico, à lista e ao CSV. | Toca num cartão para ver as faturas e as prestações. |

## Experimentar

Com Git e Node.js 24 (inclui npm), corre:

```bash
git clone https://github.com/johnnyzao/conta-a-dois.git
cd conta-a-dois
npm ci
npm run dev
```

Abre [a demonstração local](http://127.0.0.1:5178/#app/demo) para explorar uma casa fictícia. Na **Visão geral**, compara o saldo disponível com o previsto. Em **Fluxo de caixa**, filtra os movimentos e testa a exportação CSV.

Para começar com os teus dados, abre [a página inicial local](http://127.0.0.1:5178/) e segue **Entrar → Criar a nossa casa**. Define o mês de abertura e o saldo inicial. Depois regista os rendimentos e as despesas, pontuais ou recorrentes, e confirma quando o dinheiro entra ou sai. Também podes acompanhar objetivos de poupança e orçamentos para obras.

## Android e iOS

A aplicação Flutter inclui a interface numa WebView e guarda o histórico em SQLite na instalação. Funciona offline. A partir da raiz, depois de instalar as dependências npm:

```bash
npm run build:app
cd flutter_app
flutter devices
flutter run -d ID_DO_DISPOSITIVO
```

Substitui `ID_DO_DISPOSITIVO` pelo ID listado pelo Flutter. Consulta o [guia Flutter](flutter_app/README.md) para os requisitos do SDK e a compilação do APK. Para iOS precisas de macOS e Xcode.

## Onde ficam os dados

| Onde usas | Onde é guardado o histórico |
| --- | --- |
| Navegador | Armazenamento local deste navegador, com espaços separados para a casa e a demonstração. |
| Android ou iOS | Base de dados SQLite privada da instalação. |

Não há sincronização entre dispositivos. Em **Definições → Cópias de segurança**, podes exportar e restaurar um ficheiro JSON para transferir a casa. O CSV do **Fluxo de caixa** serve para analisar os movimentos e não substitui a cópia de segurança.

No Windows, a [integração opcional com o Santander](docs/banking.md) permite consultar movimentos via Enable Banking na versão web local. Só são adicionados ao histórico os movimentos que confirmares. A aplicação móvel não inclui esta integração.

## Por dentro

| Área | Onde explorar |
| --- | --- |
| Interface React e TypeScript | [`src/`](src/) · navegação, formulários e componentes Em comum |
| Regras financeiras | [`src/domain.ts`](src/domain.ts) · valores em cêntimos, recorrências e cálculo de saldos · [contrato do produto](PRODUCT.md) |
| Aplicação móvel | [`flutter_app/`](flutter_app/) · WebView e persistência SQLite |
| Identidade e movimento | [`DESIGN.md`](DESIGN.md) · [catálogo e estudos](docs/Identity/README.md) |

Na raiz, usa `npm test` e `npm run build` para verificar a lógica e o build web. `npm run test:banking` usa um serviço bancário simulado. `npm run test:e2e` corre os percursos Playwright no Chrome, em layouts de computador e telemóvel.

Alguns testes Playwright da visão geral e da transição de entrada ainda não passam com a interface atual.
