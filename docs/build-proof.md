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
