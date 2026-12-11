# GPT Chat experimental runtime

Public synthetic runtime code only. No credentials, private memory, task assignments, hidden oracles or trial outputs belong here.

ORCH-007 candidate: `runtime/orch-007/`. Node v22.16.0, no npm dependencies. Run `node runtime/orch-007/preflight.cjs` for synthetic self-tests. `cli.cjs` accepts a pinned config and JSONL commands over stdin. `reconcile-v2.py` checks receipt payloads and hash chains. The runtime is procedural instrumentation, not a security sandbox; independent qualification is required before trials. Pin exact commits, not main. Public source delivery into Chat execution sandbox remains to be verified.
