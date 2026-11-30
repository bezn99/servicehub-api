Segue o vídeo de demonstração do funcionamento do ServiceHub.

Só um aviso: o vídeo está sem áudio porque precisei gravar enquanto estava no trabalho, então não tinha como narrar a tela na hora, mas o fluxo visual dá para entender perfeitamente.

Basicamente, o sistema que criamos serve para organizar a gestão de assistências técnicas. No vídeo, eu mostro o ciclo completo funcionando na prática:

Visão do Administrador (Técnico/Lojista): Faço o login com a conta de admin e mostro como cadastrar um novo cliente e abrir uma Ordem de Serviço (OS) para ele. Depois, mostro a tela de edição da OS, onde o técnico pode adicionar os serviços e peças utilizados (o sistema já calcula o valor final do orçamento automaticamente) e ir atualizando o status do conserto (em análise, concluído, entregue, etc). Também mostro a função de Caixa, que dá o controle financeiro total da loja, registrando todas as entradas e saídas de valores de forma simples.

Visão do Cliente: No final, mostro a área do cliente. Ele mesmo pode criar uma conta no sistema usando o CPF, fazer o login e acompanhar o status atualizado do seu aparelho em tempo real, sem precisar ficar ligando para a loja.

Construímos toda essa base usando Node.js no backend com banco de dados MySQL, e o frontend com HTML, CSS e JavaScript puro, aplicando o conceito mobile-first para que a interface funcione perfeitamente na tela do celular.