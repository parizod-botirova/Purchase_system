#!/usr/bin/env python3
"""Same HTTP behaviour in both APIs (AGENTS.md Part D §10).

Sends every case in cases/*.json to each target and checks the expectations
(status, error code, data keys). With two targets it also checks that both
APIs return the same status, error code and JSON shape.

Usage:
  python3 tools/contract-tests/run.py --js http://localhost:8080 --py http://localhost:8000
  python3 tools/contract-tests/run.py --js http://localhost:8080          # one target only
Standard library only.
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

CASES_DIR = Path(__file__).parent / "cases"


def call(base: str, case: dict) -> tuple[int, object]:
    data = json.dumps(case["body"]).encode() if "body" in case else None
    req = urllib.request.Request(base.rstrip("/") + case["path"], data=data, method=case.get("method", "GET"))
    for key, value in {"Content-Type": "application/json", **case.get("headers", {})}.items():
        req.add_header(key, value)
    try:
        with urllib.request.urlopen(req, timeout=10) as res:
            return res.status, json.loads(res.read() or b"null")
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read() or b"null")


def shape(value: object) -> object:
    """JSON structure with values replaced by their type names."""
    if isinstance(value, dict):
        return {k: shape(v) for k, v in sorted(value.items())}
    if isinstance(value, list):
        return [shape(value[0])] if value else []
    return type(value).__name__


def check(case: dict, status: int, body: object) -> list[str]:
    exp = case["expect"]
    errors = []
    if status != exp["status"]:
        errors.append(f"status {status} != {exp['status']}")
    if not isinstance(body, dict) or "success" not in body:
        return errors + ["response is not an envelope"]
    if "error_code" in exp and body.get("error", {}).get("code") != exp["error_code"]:
        errors.append(f"error.code {body.get('error', {}).get('code')} != {exp['error_code']}")
    for key in exp.get("data_keys", []):
        if key not in (body.get("data") or {}):
            errors.append(f"data.{key} missing")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--js", help="NestJS API base URL")
    parser.add_argument("--py", help="FastAPI base URL")
    args = parser.parse_args()
    targets = {name: url for name, url in (("js", args.js), ("py", args.py)) if url}
    if not targets:
        parser.error("give --js and/or --py")

    failures = 0
    for file in sorted(CASES_DIR.glob("*.json")):
        for case in json.loads(file.read_text()):
            results = {name: call(url, case) for name, url in targets.items()}
            problems = [f"[{n}] {p}" for n, (s, b) in results.items() for p in check(case, s, b)]
            if len(results) == 2:
                (sa, ba), (sb, bb) = results.values()
                if sa != sb or shape(ba) != shape(bb):
                    problems.append("js and py differ in status or JSON shape")
            mark = "✓" if not problems else "✗"
            print(f"{mark} {file.stem}: {case['name']}")
            for p in problems:
                print(f"    {p}")
            failures += bool(problems)
    print(f"\n{'All cases passed' if not failures else f'{failures} case(s) failed'} ({', '.join(targets)})")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
