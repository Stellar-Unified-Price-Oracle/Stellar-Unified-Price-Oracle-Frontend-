# Publishing the SDK

**Issue:** #1199  
**Package:** `@stellar-unified-price-oracle/sdk`

## How to publish

1. Ensure `sdk/errors.ts` and `src/sdk/` build without errors:
   ```bash
   npm run sdk:build
   npm run sdk:smoke
   ```

2. Create and push a version tag:
   ```bash
   git tag sdk-v0.1.0
   git push origin sdk-v0.1.0
   ```

3. The `publish-sdk.yml` workflow fires on `sdk-v*` tags, sets the version
   from the tag, builds, runs the smoke test, and publishes with provenance.

## Exports

The package exposes two entry points:

| Import path | Contents |
|---|---|
| `@stellar-unified-price-oracle/sdk` | Client, streaming, errors |
| `@stellar-unified-price-oracle/sdk/react` | React hooks |

Both are declared in `src/sdk/package.json` under `"exports"`.

## ApiDocs examples

After publish, `ApiDocs.tsx` examples can import from the package name directly.
Until the first publish, examples use relative imports from `src/sdk/`.
