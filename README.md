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

O servidor local atende na porta 3333 (`PORT` pode alterá-la). A base SQLite continua no mesmo caminho; a biblioteca passou para `better-sqlite3`. Faça backup da base existente antes de aplicar migrações. O teste automatizado utiliza uma base temporária separada.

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

Execute `npm audit` em cada módulo após instalar. A atualização de dependências não altera o modelo de autenticação demonstrativo por ID de ONG, que **não é adequado para produção**; uma autenticação baseada em credenciais privadas e sessões/tokens e revisão de autorização são necessárias antes de expor a aplicação publicamente.
