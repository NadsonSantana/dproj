#!/usr/bin/env python3
"""Cria o backlog de scripts/github/issues.json como issues do repositório no GitHub.

Uso:
  python3 scripts/github/import_issues.py --markdown > docs/ISSUES_BACKLOG.md
  python3 scripts/github/import_issues.py              # dry-run (padrão)
  python3 scripts/github/import_issues.py --apply      # cria labels, milestones e issues

Requer o GitHub CLI (`gh`) autenticado. Repositório: variável GITHUB_REPO ou
NadsonSantana/dproj.

O script é idempotente: labels, milestones e issues já existentes (mesmo nome/título)
são reaproveitados. Issues com "state": "closed" no JSON são fechadas como concluídas.
"""

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

BACKLOG = Path(__file__).with_name("issues.json")
REPO = os.environ.get("GITHUB_REPO", "NadsonSantana/dproj")


def load_backlog():
    with BACKLOG.open(encoding="utf-8") as f:
        return json.load(f)


def issue_body(issue):
    done = issue.get("state") == "closed"
    lines = [issue["description"], "", "### Critérios de aceite", ""]
    lines += [f"- [{'x' if done else ' '}] {item}" for item in issue["acceptance"]]
    if issue.get("checklist"):
        lines += ["", "## Checklist de Entrega", ""]
        lines += [f"- [{'x' if done else ' '}] {item}" for item in issue["checklist"]]
    return "\n".join(lines)


def render_markdown(data):
    out = [
        "# Backlog de Issues",
        "",
        "> Arquivo gerado por `python3 scripts/github/import_issues.py --markdown`.",
        "> Fonte única: `scripts/github/issues.json`. Não edite este arquivo manualmente.",
        "",
        f"As issues ficam em https://github.com/{REPO}/issues. Para criar as que faltarem:",
        "",
        "```bash",
        "python3 scripts/github/import_issues.py          # revisão (dry-run)",
        "python3 scripts/github/import_issues.py --apply  # criação",
        "```",
        "",
        "As referências `#N` dos commits correspondem à coluna **Ref**, que é o número da issue no GitHub.",
        "",
        "## Labels",
        "",
        "| Label | Descrição |",
        "|---|---|",
    ]
    out += [f"| `{l['name']}` | {l['description']} |" for l in data["labels"]]
    out += ["", "## Resumo", "", "| Ref | Título | Labels | Situação |", "|---|---|---|---|"]
    out += [
        f"| #{i['ref']} | {i['title']} | {', '.join(f'`{l}`' for l in i['labels'])} | "
        f"{'Concluída' if i.get('state') == 'closed' else 'Aberta'} |"
        for i in data["issues"]
    ]
    current = None
    for issue in data["issues"]:
        if issue["milestone"] != current:
            current = issue["milestone"]
            out += ["", f"## {current}"]
        out += [
            "",
            f"### #{issue['ref']} — {issue['title']}",
            "",
            f"**Labels:** {', '.join(f'`{l}`' for l in issue['labels'])}",
            "",
            issue_body(issue),
        ]
    return "\n".join(out) + "\n"


def gh_api(path, method="GET", body=None, paginate=False):
    cmd = ["gh", "api", f"repos/{REPO}/{path}", "--method", method]
    if paginate:
        cmd += ["--paginate", "--slurp"]
    if body is not None:
        cmd += ["--input", "-"]
    result = subprocess.run(cmd, input=json.dumps(body) if body is not None else None,
                            capture_output=True, text=True)
    if result.returncode != 0:
        sys.exit(f"Erro GitHub ({method} {path}): {result.stderr.strip() or result.stdout.strip()}")
    if not result.stdout.strip():
        return None
    data = json.loads(result.stdout)
    # --slurp devolve uma lista com o array de cada página
    return [item for page in data for item in page] if paginate else data


def sync(data, apply):
    mode = "APLICANDO" if apply else "DRY-RUN"

    existing_labels = {l["name"] for l in gh_api("labels?per_page=100", paginate=True)}
    for label in data["labels"]:
        if label["name"] in existing_labels:
            continue
        print(f"[{mode}] label: {label['name']}")
        if apply:
            gh_api("labels", "POST", {**label, "color": label["color"].lstrip("#")})

    milestones = {m["title"]: m["number"] for m in gh_api("milestones?state=all&per_page=100", paginate=True)}
    for ms in data["milestones"]:
        if ms["title"] in milestones:
            continue
        print(f"[{mode}] milestone: {ms['title']}")
        if apply:
            milestones[ms["title"]] = gh_api("milestones", "POST", ms)["number"]

    existing = {i["title"]: i for i in gh_api("issues?state=all&per_page=100", paginate=True)
                if "pull_request" not in i}
    for issue in data["issues"]:
        found = existing.get(issue["title"])
        if found:
            number = found["number"]
            print(f"[ok] já existe #{number}: {issue['title']}")
        else:
            print(f"[{mode}] issue ref #{issue['ref']}: {issue['title']}")
            if not apply:
                continue
            created = gh_api("issues", "POST", {
                "title": issue["title"],
                "body": issue_body(issue),
                "labels": issue["labels"],
                "milestone": milestones.get(issue["milestone"]),
            })
            number = created["number"]
            if number != issue["ref"]:
                print(f"  aviso: criada como #{number} (ref local #{issue['ref']})")
            found = created
        if issue.get("state") == "closed" and found["state"] != "closed":
            print(f"[{mode}] fechar #{number} como concluída")
            if apply:
                gh_api(f"issues/{number}", "PATCH", {"state": "closed", "state_reason": "completed"})


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--markdown", action="store_true", help="imprime o backlog em Markdown")
    group.add_argument("--apply", action="store_true", help="cria os itens no GitHub")
    args = parser.parse_args()

    data = load_backlog()
    if args.markdown:
        sys.stdout.write(render_markdown(data))
        return
    sync(data, args.apply)


if __name__ == "__main__":
    main()
