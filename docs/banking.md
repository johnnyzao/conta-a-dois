# Importar movimentos do Santander

A integração é opcional e está disponível apenas na aplicação web local, no Windows. Usa o Enable Banking em modo de leitura. Não inicia pagamentos nem sincroniza os dados da casa com outros dispositivos.

1. No [painel do Enable Banking](https://enablebanking.com/cp/applications), regista a aplicação em **Production**. Indica `https://localhost:5179/banking/callback` como URL de redirecionamento e deixa o navegador gerar a chave privada.
   - Usa o teu email como contacto de proteção de dados. As páginas locais são `https://localhost:5179/banking/privacy` e `https://localhost:5179/banking/terms`. Ficam disponíveis após configurares a integração. Consulta a [documentação do Enable Banking sobre o modo restrito](https://enablebanking.com/docs/faq#why-are-a-data-protection-email-and-links-to-app-terms-and-privacy-required-in-production).
2. Em **Activate by linking accounts**, seleciona **Santander Portugal**, autoriza a consulta da conta e confirma que a aplicação passa a **Active** em modo restrito.
3. Na raiz do projeto, executa `npm run banking:setup`. Indica o caminho para o ficheiro `.pem` descarregado e, quando o assistente perguntar, aceita confiar no certificado local para o redirecionamento em Chrome ou Edge. A configuração e a chave ficam em `%LOCALAPPDATA%\ContaADois\Banking`.
4. Executa `npm run dev`, abre `http://127.0.0.1:5178` e entra na tua casa. Em **Definições → Santander → Ligar Santander**, confirma no banco a autorização de **Informação de Contas**.
5. Escolhe o mês e a conta, seleciona **Importar movimentos** e revê as saídas em euros. Podes criar uma despesa já paga, pagar uma despesa existente ou associar um pagamento que já registaste. Nada entra no histórico até confirmares. Para terminar a ligação, usa **Desligar** no mesmo painel.

A autorização e a importação devem ser feitas no mesmo navegador em que abriste a casa. O modo de demonstração e a aplicação Flutter não incluem esta integração.
