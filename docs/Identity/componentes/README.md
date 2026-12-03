# Biblioteca Em comum

O catálogo aprova a superfície Espresso como base dos ecrãs da aplicação. A variante Marfim usa os mesmos componentes. [Catálogo interativo](http://127.0.0.1:5178/previews/identidade/)

| Família           | Componentes                                                  | Utilização                                                                                                                                         |
| ----------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Superfícies       | `Panel`                                                      | Agrupa conteúdo com título e ação opcionais.                                                                                                       |
| Ações             | `Button`, `IconButton`, `ExportButton`                       | Variantes principal, secundária, discreta e destrutiva. As ações só com ícone têm nome acessível.                                                  |
| Formulários       | `FormField`, `DataForm`, `SelectField`, `Choice`             | Campos rotulados, erros e instruções associados. O seletor usa o teclado nativo e apresenta o menu Espresso onde o browser permite personalizá-lo. |
| Navegação         | `Segmented`, `Tabs`, `Pagination`, `Disclosure`              | Escolhas de perspetiva, painéis por separador, paginação e expansão de detalhes.                                                                   |
| Estados           | `Avatar`, `Badge`, `Notice`, `Empty`, `Skeleton`, `Progress` | Confirmação, erro, vazio e carregamento. `Progress` recebe um valor e um total conhecidos.                                                         |
| Montantes         | `Amount`, `Metric`, `Stat`                                   | Recebem cêntimos do domínio. O total final é legível por tecnologias de apoio durante toda a contagem.                                             |
| Tabelas           | `Table`, `TableFrame`                                        | A primeira monta linhas por coluna. A segunda dá uma região de scroll comum às tabelas com cabeçalhos e ações próprios.                            |
| Sobreposições     | `Modal`                                                      | Diálogo nativo para formulário, confirmação e detalhe.                                                                                             |
| Resumo financeiro | `BalanceSummary`, `MoneyFlow`                                | Saldo previsto, disponível e despesas por pagar. Os indicadores de entradas e despesas usam uma escala comum.                                      |

## Integração

`ExportButton` apresenta um visto breve no próprio botão do backup JSON e do CSV. No navegador, confirma o início da transferência. Na aplicação móvel, espera pela resposta do diálogo de gravação e confirma apenas quando este devolve o ficheiro guardado.

Importa pela entrada pública da biblioteca para carregar os componentes, tokens e estilos. Coloca `className="em-comum-ui"` e `data-tone="espresso"` na superfície. O domínio fornece os montantes, os estados de pagamento e as operações. [API partilhada](../../../src/components/index.ts) · [Tokens](../../../src/components/tokens.css)

O movimento da superfície é ativado com `data-ec-motion="full"`, ligado à preferência da aplicação. Os controlos preservam os estados de foco, validação e seleção quando se repete a entrada. [Estilos de movimento](../../../src/components/motion.css)

Para rever alterações, usa o catálogo, a [visão geral com dados de demonstração](http://127.0.0.1:5178/#app/demo) e os testes Playwright em desktop e telemóvel.
