# Be-The-Hero
Projeto resultado da Semana Omnistack 11.0

## Desenvolvimento local (dependências atualizadas)

Requer Node.js **22.22.2+ (na série 22) ou 24.15+ (na série 24)** (recomendado Node 22 LTS) e npm. Cada módulo possui um `package-lock.json` próprio. Utilize apenas npm; os lockfiles Yarn antigos foram removidos para não manter duas árvores de resolução divergentes.

### Backend

```sh
cd backend
npm ci
npx knex migrate:latest
npm test
npm start
```

O servidor local atende em `127.0.0.1:3333` (`PORT` e `HOST` podem alterar a porta/endereço). A base local padrão é agora `backend/src/database/local.sqlite`, ignorada pelo Git. Para migrar uma base antiga, faça backup, trabalhe primeiro numa cópia isolada e configure explicitamente `DATABASE_PATH`. Não reutilize a base histórica do repositório sem verificar os dados. O teste automatizado utiliza exclusivamente uma base temporária.

### Frontend

```sh
cd frontend
npm ci
npm test
npm start
npm run build
```

O frontend usa Vite/React; configure `VITE_API_URL` quando a API não estiver em `http://localhost:3333`.

### Mobile

```sh
cd mobile
npm ci
npm run check
npm run export
npm start
```

O aplicativo usa Expo SDK 58 e React Native 0.88. Para um dispositivo físico configure `EXPO_PUBLIC_API_URL` com um endereço acessível da API (preferir HTTPS fora do desenvolvimento local). Teste Android e iOS em dispositivos ou emuladores antes de publicar.

Execute `npm audit` em cada módulo após instalar. A autenticação por ID foi substituída por ID **e palavra-passe**, hash scrypt com salt aleatório e sessão opaca revogável com duração de 8 horas. Novos cadastros requerem uma palavra-passe com pelo menos 12 caracteres e no máximo 128 bytes UTF-8. As contas antigas ficam bloqueadas após migração, até recuperação administrativa com verificação independente de titularidade. Veja [SECURITY.md](SECURITY.md) para a migração e limitações.

### Contrato da API

- `POST /ongs`: dados da ONG + `password`, retorna `id` público.
- `POST /sessions`: `{ id, password }`, retorna `{ id, name, token, expiresAt }`. Use `Authorization: Bearer <token>` para `GET /profile`, `POST /incidents`, `DELETE /incidents/:id` e `DELETE /sessions` (revoga sessão).
- `GET /incidents` e `GET /ongs` permanecem públicos para o catálogo. Não expõem hashes de credenciais ou tokens.

O frontend usa armazenamento de sessão do navegador, não o ID público como credencial. Para uma API publicada, configure HTTPS no proxy, `NODE_ENV=production`, `DATABASE_PATH` e `CORS_ORIGINS` com origens HTTPS exactas separadas por vírgulas. **Não** publicar sem validar a recuperação e os bloqueios restantes.

## Verificação automatizada

O workflow `Dependency and application checks` executa em cada push e pull request, sem publicar nem fazer deploy: instalações limpas, auditoria npm (incluindo dependências de desenvolvimento), árvore de dependências, teste da API, testes e build Vite, verificação do SDK Expo e exportação Web/Android/iOS, seguida de teste de integração Chromium com uma API real e base SQLite temporária.

Para repetir a integração localmente, a porta 3333 deve estar livre. Os três módulos devem estar instalados; a API e os servidores de ficheiros são iniciados pelo teste, utilizando apenas loopback e dados fictícios.

```sh
(cd backend && npm ci && npm test)
(cd frontend && npm ci && npm test && VITE_API_URL=http://127.0.0.1:3333 npm run build)
(cd mobile && npm ci && npm run check && EXPO_PUBLIC_API_URL=http://127.0.0.1:3333 npm run export)
(cd frontend && npx playwright install chromium && npm run test:e2e)
```

Se já tiver Chromium instalado, pode definir `CHROMIUM_PATH` para o executável. O teste da aplicação mobile em Chromium utiliza a exportação Expo Web; não substitui testes em dispositivos Android/iOS nem valida o envio real de mensagens. Não executar contra uma API pública ou base de dados real. Consulte [SECURITY.md](SECURITY.md) antes de considerar uma publicação.
