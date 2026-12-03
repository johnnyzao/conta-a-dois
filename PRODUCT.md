# Conta a Dois

Aplicação pessoal para gerir a conta conjunta da casa. Cada instalação mantém o seu histórico, em euros e português de Portugal.

## Contrato financeiro

- Os montantes são guardados em cêntimos inteiros. A casa começa com um saldo conjunto e um mês de abertura.
- Os rendimentos e as despesas são introduzidos manualmente. Podem ser pontuais, mensais ou anuais. Cada série gera uma ocorrência por período, a partir da primeira data indicada. Nos meses mais curtos, o dia fica limitado ao último dia do mês.
- Os rendimentos previstos entram no saldo disponível ao confirmar o recebimento. As despesas podem ser registadas já realizadas ou confirmadas quando o dinheiro sair da conta. Um registo parcial deixa o remanescente previsto.
- O saldo disponível acumula o saldo inicial, os rendimentos recebidos, as saídas e as contribuições de poupança realizadas. O corte é hoje ou o fim do mês consultado, consoante a data anterior.
- O saldo previsto inclui também rendimentos e despesas pendentes até ao fim do mês, bem como a parte do plano de poupança ainda em falta.
- Em Cartões, cada prestação entra no mês de vencimento da fatura. Registar a saída da fatura aplica o valor às prestações pendentes. O limite ocupado inclui prestações futuras em falta.
- As contribuições são agregadas por objetivo e por mês para calcular quanto falta ao plano conjunto.

## Histórico e persistência

No Android e iOS, o Flutter guarda os registos em SQLite e verifica a revisão em cada gravação. Ao atualizar uma instalação anterior, a app migra a casa guardada na interface embutida antes de abrir os dados. Os backups JSON v1 continuam a incluir o histórico anterior, incluindo campos de divisão e acertos. Esses acertos ficam fora do fluxo de caixa conjunto.

A Visão geral apresenta os totais e saldos com atalhos para os registos. O detalhe mantém-se nas páginas de rendimentos, despesas, fluxo de caixa, cartões, casa, poupança e obras. A instalação funciona localmente. A cópia JSON permite recuperar os registos ou levá-los manualmente para outro dispositivo.
