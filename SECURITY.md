# Segurança

Este projecto é uma demonstração de desenvolvimento; CI verde não é certificação de prontidão para produção.

## Autenticação e autorização

- O ID da ONG é público e nunca constitui uma credencial. Novas ONGs escolhem palavra-passe privada (mínimo 12 caracteres, máximo 128 bytes UTF-8).
- A base guarda apenas o hash scrypt versionado com salt aleatório por conta. A API devolve tokens opacos de 256 bits, guarda apenas SHA-256 dos tokens e rejeita sessões expiradas (8 horas), revogadas e inválidas. Logout revoga a sessão no servidor; reset revoga todas as sessões da ONG.
- Perfil e operações de criação/exclusão de casos dependem da sessão validada no servidor. A exclusão usa o ID da ONG da sessão, incluindo na condição da mutação. IDs fornecidos no corpo não atribuem propriedade.
- A listagem pública de ONGs usa uma projecção de campos explícita. Os contactos públicos continuam visíveis para o propósito original; validar consentimento e limitar os dados conforme a política da organização.
- O login/cadastro usa limitação de 20 pedidos combinados por IP a cada 15 minutos (memória por processo), com máximo de quatro derivações scrypt em simultâneo por processo. Em produção é necessário um limitador distribuído, protecção de abuso e configuração correcta de IP no proxy de confiança; não confiar cegamente em X-Forwarded-For.
- O frontend guarda o token em sessionStorage; scripts da mesma origem conseguem lê-lo. Rever CSP, segurança de XSS, dependências e eventual migração para cookies HttpOnly com protecção CSRF antes de produção. Não incluir tokens em URLs/logs, nem permitir HTTP fora de loopback de desenvolvimento.
- A API limita JSON a 16 KiB e CORS a origens configuradas (no desenvolvimento também localhost/127.0.0.1); produção requer origens HTTPS explícitas e DATABASE_PATH. HTTPS deve terminar num proxy configurado; CORS não substitui autorização.

## Migração de contas antigas

1. **Não** aplicar directamente à base real. Confirmar permissões, integridade e titularidade dos dados, fazer backup verificável, testar em cópia isolada e aprovar janela de manutenção. Fechar o acesso ao servidor antigo para que nenhuma instância continue a aceitar ID como credencial.
2. Na cópia, executar a partir de `backend`: `DATABASE_PATH=/caminho/para/copia.sqlite npx knex migrate:latest`. A migração preserva ONGs/IDs/casos, cria coluna de hash e tabela de sessões. As contas antigas ficam com hash NULL e não podem iniciar sessão; não há reaproveitamento de IDs como palavras-passe, nem reset automático por dados públicos. O downgrade da migração é deliberadamente bloqueado.
3. Recuperação: o responsável deve verificar independentemente a titularidade por canal privado previamente confiável. Se não puder confirmar, manter a conta bloqueada. Não aceitar apenas o e-mail, contacto ou ID que constam do catálogo. A operação administrativa abaixo deve ocorrer num ambiente isolado, com acesso restrito à base, titularidade confirmada e registo de auditoria administrativo (sem segredos).
4. O operador pode definir uma nova credencial privada para a ONG confirmada e revogar todas as sessões dela. A palavra-passe nunca deve entrar em argumentos, histórico de shell, logs ou ficheiros públicos. Exemplo Bash, usando input oculto e variável temporária:

```bash
read -rs -p 'Nova palavra-passe: ' NEW_PASSWORD; printf '\n'
printf '%s' "$NEW_PASSWORD" | DATABASE_PATH=/caminho/para/copia.sqlite node scripts/reset-ong-password.js ID_DA_ONG --verified-owner
unset NEW_PASSWORD
```

O comando não verifica identidade por si; a flag é uma declaração do operador, não uma prova. Não executar contra dados reais até o responsável aprovar o processo e o canal seguro de entrega/definição da credencial. Não partilhar credenciais em e-mails ou chat. Para rollback, manter o servidor vulnerável desligado e restaurar a cópia de backup offline; não expor a versão antiga.

## Outros bloqueios

- A base SQLite histórica foi retirada da árvore Git actual; o ficheiro local não é apagado e o histórico Git não foi reescrito. Se contiver dados reais, avaliar exposição, medidas de privacidade, eventual rotação/remoção do histórico e caches, mediante autorização do responsável.
- Validar fluxo de recuperação administrativa, backups, configuração do proxy/TLS, política de contactos, observabilidade sem segredos e resistência a abuso numa staging antes de publicação. O comando administrativo não inclui verificação de identidade nem uma trilha de auditoria própria.
- A exportação Expo Web e bundles Android/iOS não são testes dos binários nativos em dispositivos. Validar antes de publicar em lojas.

## Validação contínua

O workflow usa permissões de leitura, sem credenciais nem deploy. Testa migração de dados fictícios, hash, sessões, autorização, recuperação offline, CORS, rate limit e integração Chromium com API e SQLite temporários. Não utiliza a base histórica nem envia e-mails/mensagens.

## Reportar vulnerabilidades

Contactar o mantenedor por canal privado, ou pelo mecanismo privado de reporte do GitHub se disponível. Não incluir credenciais ou dados pessoais em issues públicas.
