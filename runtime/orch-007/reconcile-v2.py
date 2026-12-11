#!/usr/bin/env python3
import argparse, hashlib, json
from pathlib import Path

def sha(s):
    return hashlib.sha256(s.encode('utf-8')).hexdigest()

def canonical(x):
    return json.dumps(x, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False)

def reconcile(doc, journal=None, observed_ids=None):
    rows = doc['receipts']
    events = [r['event'] for r in rows]
    if journal is not None and journal != events:
        raise ValueError('journal/receipt disagreement')
    if observed_ids is not None and observed_ids != [e['receipt_id'] for e in events]:
        raise ValueError('observed tool receipt mismatch')
    prev, last, total, memory, nav_calls, nav_bytes = '0' * 64, -1, 0, 0, 0, 0
    ids = set()
    for i, row in enumerate(rows, 1):
        e = dict(row['event']); digest = e.pop('digest'); output = row['output']
        clock = int(e['monotonic_ns']); size = len(output.encode('utf-8'))
        if e['seq'] != i or e['prev'] != prev or clock < last or e['receipt_id'] in ids:
            raise ValueError('sequence/clock/duplicate receipt')
        if e['returned_utf8_bytes'] != size or sha(output) != e['output_sha256'] or sha(canonical(e)) != digest:
            raise ValueError('payload or digest mismatch')
        ids.add(e['receipt_id']); prev, last = digest, clock
        total += size; memory += e['memory_bytes']
        if e['op'] in ('search', 'read', 'memory'):
            nav_calls += 1; nav_bytes += size
    result = dict(count=len(rows), bytes=total, memory_bytes=memory, navigation_calls=nav_calls, navigation_bytes=nav_bytes, digest=prev)
    if 'summary' in doc and any(doc['summary'][k] != v for k, v in result.items()):
        raise ValueError('summary mismatch')
    return result

def main():
    p = argparse.ArgumentParser(); p.add_argument('receipts'); p.add_argument('--journal'); p.add_argument('--observed-ids'); args = p.parse_args()
    doc = json.loads(Path(args.receipts).read_text(encoding='utf-8'))
    journal = [json.loads(x) for x in Path(args.journal).read_text(encoding='utf-8').splitlines()] if args.journal else None
    observed = json.loads(Path(args.observed_ids).read_text(encoding='utf-8')) if args.observed_ids else None
    print(json.dumps(reconcile(doc, journal, observed), sort_keys=True))

if __name__ == '__main__':
    main()
