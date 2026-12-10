# Security Policy

## Reporting a vulnerability

Please do not open a public issue for a vulnerability.

Use GitHub's private reporting: https://github.com/nirholas/carsearch/security/advisories/new

You will get an acknowledgement within 3 business days and a status update within 10. Fixes ship in the next release with credit to the reporter unless you prefer otherwise.

## Scope

In scope: this repository's code and its documented configuration. Out of scope: third-party services it talks to, and findings that need a compromised machine or a leaked key.

## Supported versions

The latest release (or the default branch when there are no releases) receives fixes.

<!-- pq-crypto:start -->
## Cryptography and post-quantum readiness

Reviewed 2026-12-10 against NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA), NIST IR 8547 and NSA CNSA 2.0.

| Area | What this repository uses | Quantum status |
|---|---|---|
| Transport (Node.js) | TLS comes from the OpenSSL bundled with Node. `engines.node` is `^22.20.0 \|\| >=24.5.0`. | Node 22.20+ and 24.5+ bundle OpenSSL 3.5, which offers the hybrid X25519MLKEM768 key exchange (X25519 plus ML-KEM-768, FIPS 203) by default. Node 18 and 20 are end of life and bundle OpenSSL 3.0, which cannot negotiate it. |
| Database connection | `src/store/pg-ssl.ts` connects to Postgres with the server certificate verified (`rejectUnauthorized: true`) for every remote host, with an optional private CA in `DATABASE_CA_CERT`. Verification is skipped only when the connection URL says `sslmode=no-verify`, which the store logs as a warning every time it is used. | The hybrid key exchange is negotiated when the database server supports it. The opt-out is explicit, off by default, and documented in `docs/deploy.md` as never for production. |
| Listing ids | `src/sources/craigslist.ts` and `src/sources/jsonld-marketplace.ts` derive a listing id from a SHA-1 of the listing's own URL or fields. The id is a dedupe key, not a signature, MAC or integrity check. | Not a security use. Kept as SHA-1 because the ids are the primary key of the stored price history, so changing the digest would orphan it. |
| Keys and signatures | The crawler and API sign, encrypt and issue no tokens. The only `Math.random` picks a hero photo for the home page. | Nothing to migrate beyond the transport above. |

Dates that apply: NIST IR 8547 (final, October 2026) deprecates quantum-vulnerable signatures and key establishment (RSA, ECDSA, EdDSA, ECDH) after 2030 and disallows them after 2035, and disallows 112-bit symmetric ciphers in 2030. CNSA 2.0 requires quantum-resistant algorithms in new US National Security System acquisitions from 2027-01-01. AES-256 and SHA-256 or stronger keep their security margin against quantum search.

Report a weakness in this section the same way as any other vulnerability. To re-run the scan: `node scripts/pq-scan.mjs <path-to-this-repo>` from [nirholas/three.ws](https://github.com/nirholas/three.ws).
<!-- pq-crypto:end -->
