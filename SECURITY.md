# Segurança

Este projecto é uma demonstração de desenvolvimento. A actualização de dependências e a passagem de CI não equivalem a uma certificação de segurança ou prontidão para produção.

## Validação contínua

O workflow de verificação usa permissões mínimas de leitura, não necessita de segredos nem faz deploy. Verifica as três árvores npm, a API, os clientes e os bundles Expo. Os testes de integração usam dados fictícios, uma base SQLite temporária e servidores locais; não enviam e-mails ou mensagens.

## Revisão da autenticação e dados (bloqueadores de publicação)

- **Crítico:** o ID da ONG funciona simultaneamente como identificador e credencial. O contrato HTTP público expõe identificadores de ONG e as operações de perfil/escrita confiam nesse ID. Não existe uma sessão autenticada real. O teste que rejeita um ID diferente na exclusão não oferece segurança contra a utilização do ID de outra ONG. Não expor a aplicação publicamente com este modelo.
- **Alto:** a base SQLite histórica está versionada. Antes de publicar, confirmar que contém apenas dados fictícios e rever com o responsável uma eventual remoção do histórico, sem apagar dados de utilizadores. Não utilizar a base histórica nos testes.
- **Alto:** falta validação de entrada consistente, limitação de tentativas de autenticação e restrição de origens CORS para produção. Os contactos públicos devem ser conscientemente disponibilizados pelas ONGs.
- **Compatibilidade:** os bundles Expo não são binários nativos assinados. A navegação, contactos e comportamento de rede precisam de validação em dispositivo/emulador Android/iOS.

A migração de autenticação proposta deve separar identificador e credencial, guardar apenas hashes fortes de palavras-passe, usar sessões revogáveis e expiradas, aplicar autorização server-side em cada mutação e permitir recuperação das contas antigas apenas mediante verificação de identidade. Deve evitar aceitar e-mails ou IDs públicos como prova de identidade, expirar credenciais antigas e exigir HTTPS. Definir a recuperação segura antes de migrar contas existentes.

## Reportar vulnerabilidades

Contactar o mantenedor através de um canal privado; se disponível, utilizar o mecanismo privado de reporte de vulnerabilidades do GitHub. Não incluir credenciais, dados pessoais ou pormenores sensíveis em issues públicas.
