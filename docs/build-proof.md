# Local proof logs (generated 2026-12-23T04:47:52Z)

## Tool versions
```
node v24.21.0
npm  11.19.0
aws  aws-cli/2.15.36 Python/3.11.9 Darwin/27.2.0 source/arm64 prompt/off
ampx 1.10.1
```

## Frontend build (npm run build)
```
tsc -b && vite build  -> OK, dist/ emitted (index.html + hashed css/js)
```

## Backend typecheck (tsc --noEmit -p amplify/tsconfig.json)
```
exit 0 (no type errors)
```

## Backend synth, NO deploy (npx cdk synth --quiet, context injected via cdk.json)
```
exit 0; CloudFormation templates written to cdk.out/ (gitignored):
  amplify-knockcheck-synthcheck-sandbox-ff7127f6e2.template.json: 3 resources
  amplifyknockchecksynthchecksandboxff7127f6e2auth656C5282.nested.template.json: 7 resources
  amplifyknockchecksynthchecksandboxff7127f6e2dataABFE6C45.nested.template.json: 27 resources
  amplifyknockchecksynthchecksandboxff7127f6e2dataamplifyDataAmplifyTableManager5EE9150B.nested.template.json: 9 resources
  amplifyknockchecksynthchecksandboxff7127f6e2dataamplifyDataTodo87495316.nested.template.json: 38 resources
```

## backend-data branch (data models + QR mint mutation + public validate query)
generated 2026-12-23T04:57:35Z

### Frontend build (npm run build)
```
tsc -b && vite build -> OK, dist/ emitted
```

### Backend typecheck (tsc --noEmit -p amplify/tsconfig.json)
```
exit 0 (no type errors; validate + schedule handlers, data schema, backend wiring)
```

### Backend synth, NO deploy (npx cdk synth --quiet)
```
exit 0; both Lambdas esbuild-bundled; env types generated to .amplify/generated/env/.
Visit table carries the byTokenHash GSI (HASH key tokenHash). Stacks synthesized:
  amplify-knockcheck-synthcheck-sandbox-ff7127f6e2.template.json: 4 resources
  amplifyknockchecksynthchecksandboxff7127f6e2auth656C5282.nested.template.json: 11 resources
  amplifyknockchecksynthchecksandboxff7127f6e2dataABFE6C45.nested.template.json: 36 resources
  amplifyknockchecksynthchecksandboxff7127f6e2dataamplifyDataAccountEA02635F.nested.template.json: 40 resources
  amplifyknockchecksynthchecksandboxff7127f6e2dataamplifyDataAmplifyTableManager5EE9150B.nested.template.json: 9 resources
  amplifyknockchecksynthchecksandboxff7127f6e2dataamplifyDataAppUserA2A748F3.nested.template.json: 40 resources
  amplifyknockchecksynthchecksandboxff7127f6e2dataamplifyDataFunctionDirectiveStack60197754.nested.template.json: 13 resources
  amplifyknockchecksynthchecksandboxff7127f6e2dataamplifyDataVisit326D8738.nested.template.json: 44 resources
  amplifyknockchecksynthchecksandboxff7127f6e2dataamplifyDataWorker371BE338.nested.template.json: 40 resources
  amplifyknockchecksynthchecksandboxff7127f6e2storage0F420CCE.nested.template.json: 8 resources
```

### Models and operations
```
Models (owner-based auth): Account, AppUser, Worker, Visit.
Visit stores only tokenHash (sha256), never the raw token; GSI byTokenHash.
scheduleVisit  mutation  allow.authenticated()  -> mints token, stores hash, returns raw token once.
validateVisit  query     allow.publicApiKey()   -> hash lookup, 24h check in code, generic fail, 4 display fields.
Public auth gate is on the validateVisit QUERY only, never on any model.
```
