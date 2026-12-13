"""Server CLI for managing möbius user accounts and Standard/Pro tiers.

Usage:
    python -m moebius.account create <username>           Create account & print generated password once
    python -m moebius.account password <username>         Reset password & revoke all active sessions
    python -m moebius.account tier <username> <pro|std>   Set account tier to 'pro' or 'standard'
    python -m moebius.account delete <username>           Delete account and all owned data
    python -m moebius.account list                        List all accounts
"""

from __future__ import annotations

import sys
from typing import List

from . import auth, db


def run_cli(args: List[str]) -> int:
    db.init_db()
    if not args or (args[0] != "list" and len(args) < 2):
        print(__doc__.strip())
        return 1

    cmd = args[0].strip().lower()
    username = args[1].strip().lower() if len(args) > 1 else ""

    if cmd == "list":
        for u in db.list_users(only_authenticated=True):
            tier = u.get("account_tier") or "standard"
            print(f"{u['id']}\t{u['username']}\ttier={tier}\t(token_version={u['token_version']})")
        return 0

    existing = db.get_user_by_username(username, require_password=False)

    if cmd == "tier":
        if len(args) < 3 or not existing:
            print("Usage: python -m moebius.account tier <username> <pro|standard>", file=sys.stderr)
            return 1
        new_tier = db.set_user_tier(existing["id"], args[2])
        print(f"Account '{username}' set to tier: {new_tier}")
        return 0

    if cmd == "create":
        if existing or username == "local":
            print("Error: Account already exists.", file=sys.stderr)
            return 1
        pw = auth.generate_readable_password()
        db.create_user(username, username, auth.hash_password(pw))
        print(f"Username: {username}\nPassword: {pw}")
        return 0

    if not existing or not existing.get("pw_hash"):
        print("Error: Account not found.", file=sys.stderr)
        return 1

    if cmd == "password":
        pw = auth.generate_readable_password()
        new_ver = db.update_user_password(existing["id"], auth.hash_password(pw))
        print(f"Username: {username}\nPassword: {pw}")
        print(f"All existing sessions for '{username}' revoked immediately (token_version={new_ver}).")
        return 0

    if cmd == "delete":
        db.delete_user(existing["id"])
        print(f"Deleted account '{username}' and all associated plans, events, to-dos, and push subscriptions.")
        return 0

    print(__doc__.strip(), file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(run_cli(sys.argv[1:]))
