# Deploying to Vercel

New Vercel project, `*.vercel.app` domain, default region, one VTEX app key shared by Production and Preview.

## 1. Before the first deploy

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build
```

Commit and push the branch (GitHub/GitLab/Bitbucket).

## 2. Create the project

1. https://vercel.com/new → import the repository.
2. Framework preset **Next.js** (auto-detected). Root directory `./`. Keep the default build/install commands (`next build`, `npm install`).
3. Node.js version: **24.x** (Project → Settings → Build and Deployment). Anything ≥ 20.9 works.
4. No `vercel.json` is needed: route handlers run on the Node.js runtime in the default region.

## 3. Environment variables

Project → Settings → Environment Variables, ticking **Production** and **Preview**:

| Name | Value | Notes |
|---|---|---|
| `VTEX_ACCOUNT` | `seglobal4` | |
| `VTEX_ENVIRONMENT` | `vtexcommercestable` | |
| `VTEX_WORKSPACE` | `master` | |
| `VTEX_APP_KEY` | app key | mark **Sensitive** |
| `VTEX_APP_TOKEN` | app token | mark **Sensitive** |
| `VTEX_SALES_CHANNEL` | `1` | |
| `VTEX_LOCALE` | `en-US` | |
| `DATA_SOURCE` | `vtex` | |

CLI alternative:

```bash
npm i -g vercel
vercel link                      # pick/create the project
vercel env add VTEX_APP_TOKEN    # repeat per variable, choose Production + Preview
vercel --prod
```

## 4. Deploy

Click **Deploy** (or `vercel --prod`). Pushes to the production branch deploy to Production; other branches/PRs get Preview URLs.

## 5. One-time VTEX setup on `seglobal4`

1. **App key permissions** (Admin → Account settings → Roles, role assigned to the key):
   Dynamic Storage (read, insert/update, edit schema), Organization Units (view + `Edit_Organization_Unit`),
   Pricing (read prices), Catalog (view product).
   Today the key gets **403 on Organization Units**, so "request to buy" cannot create the org unit until this is added.
2. **Saved-cart schema** (writes to the account, run deliberately):
   ```bash
   npm run setup:masterdata             # dry run, prints the schema
   npm run setup:masterdata -- --apply  # PUT dataentities/tidewalk_savedCart/schemas/v1
   ```
3. **Test buyer**: a Buyer Portal user (username + password) in one of the Tidewalk contracts, to smoke-test login, quotes and the cart.
4. **Inventory**: SKUs currently report `AvailableQuantity: 0`, so prices show as 0 and items cannot be added to the cart.

## 6. Smoke test on the deployment URL

```bash
URL=https://<project>.vercel.app
curl -s -X POST $URL/api/graphql -H 'content-type: application/json' -d '{"query":"{ categoryTree { name slug } }"}'
curl -s -X POST $URL/api/graphql -H 'content-type: application/json' -d '{"query":"{ search(first: 3, term: \"\") { products { pageInfo { totalCount } } } }"}'
curl -s -c jar -X POST $URL/api/auth/login -H 'content-type: application/json' -d '{"login":"<user>","password":"<password>"}'
curl -s -b jar -X POST $URL/api/graphql -H 'content-type: application/json' -d '{"query":"{ b2bSession { email contract { name } orgUnit { name } roles } }"}'
curl -s -b jar -o /dev/null -w '%{redirect_url}\n' $URL/api/checkout   # → https://seglobal4.myvtex.com/checkout/?orderFormId=...#/cart
```

## Notes

- **Hosted checkout and login**: the auth cookie lives on the Vercel domain. `seglobal4.myvtex.com` cannot read it, so the hosted checkout may ask the buyer to identify again. The cart itself carries over (orderFormId in the URL). A custom domain sharing a parent with a VTEX-configured checkout host removes this.
- **Abuse protection**: `registerProspect` and `/api/auth/login` are public. Add a Vercel Firewall rate-limit rule for `/api/auth/login` and `/api/graphql` (e.g. 20 req/min per IP), and a captcha on the request-to-buy form.
- Rotating the app key: update both variables in Vercel and redeploy.
