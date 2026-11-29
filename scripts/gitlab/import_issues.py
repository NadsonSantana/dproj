#!/usr/bin/env python3
"""Importa o backlog de scripts/gitlab/issues.json para um projeto GitLab.

Uso:
  python3 scripts/gitlab/import_issues.py --markdown > docs/GITLAB_ISSUES_BACKLOG.md
  python3 scripts/gitlab/import_issues.py              # dry-run (padrão)
  python3 scripts/gitlab/import_issues.py --apply      # cria labels, milestones e issues

Variáveis de ambiente (para --apply e dry-run):
  GITLAB_URL         ex.: https://gitlab.com
  GITLAB_TOKEN       Personal/Project Access Token com escopo `api`
  GITLAB_PROJECT_ID  ID numérico ou caminho URL-encoded (ex.: grupo%2Fdproj)

O script é idempotente: labels, milestones e issues já existentes (mesmo
nome/título) são ignorados.
"""

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

BACKLOG = Path(__file__).with_name("issues.json")


def load_backlog():
    with BACKLOG.open(encoding="utf-8") as f:
        return json.load(f)


def issue_body(issue):
    lines = [issue["description"], "", "### Critérios de aceite", ""]
    lines += [f"- [ ] {item}" for item in issue["acceptance"]]
    return "\n".join(lines)


def render_markdown(data):
    out = [
        "# Backlog de Issues GitLab",
        "",
        "> Arquivo gerado por `python3 scripts/gitlab/import_issues.py --markdown`.",
        "> Fonte única: `scripts/gitlab/issues.json`. Não edite este arquivo manualmente.",
        "",
        "## Status de sincronização",
        "",
        "Pendente: o ambiente ainda não possui `glab`, MCP do GitLab nem token de API.",
        "Assim que o acesso estiver disponível, execute:",
        "",
        "```bash",
        "export GITLAB_URL=https://gitlab.com",
        "export GITLAB_TOKEN=<token com escopo api>",
        "export GITLAB_PROJECT_ID=<id do projeto>",
        "python3 scripts/gitlab/import_issues.py          # revisão (dry-run)",
        "python3 scripts/gitlab/import_issues.py --apply  # criação",
        "```",
        "",
        "As referências `#N` usadas nos commits correspondem à coluna **Ref**. Em um",
        "projeto GitLab vazio, a importação em ordem preserva a mesma numeração (IID).",
        "",
        "## Labels",
        "",
        "| Label | Descrição |",
        "|---|---|",
    ]
    out += [f"| `{l['name']}` | {l['description']} |" for l in data["labels"]]
    out += ["", "## Resumo", "", "| Ref | Título | Labels |", "|---|---|---|"]
    out += [
        f"| #{i['ref']} | {i['title']} | {', '.join(f'`{l}`' for l in i['labels'])} |"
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


class GitLab:
    def __init__(self, url, token, project):
        self.base = f"{url.rstrip('/')}/api/v4/projects/{project}"
        self.token = token

    def request(self, method, path, params=None, body=None):
        url = self.base + path
        if params:
            url += "?" + urllib.parse.urlencode(params)
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(url, data=data, method=method)
        req.add_header("PRIVATE-TOKEN", self.token)
        req.add_header("Content-Type", "application/json")
        with urllib.request.urlopen(req) as resp:
            return json.load(resp)

    def list_all(self, path, params=None):
        page, items = 1, []
        while True:
            batch = self.request("GET", path, {**(params or {}), "per_page": 100, "page": page})
            items += batch
            if len(batch) < 100:
                return items
            page += 1


def sync(data, apply):
    missing = [v for v in ("GITLAB_URL", "GITLAB_TOKEN", "GITLAB_PROJECT_ID") if not os.environ.get(v)]
    if missing:
        sys.exit(f"Variáveis ausentes: {', '.join(missing)}")
    gl = GitLab(os.environ["GITLAB_URL"], os.environ["GITLAB_TOKEN"], os.environ["GITLAB_PROJECT_ID"])
    mode = "APLICANDO" if apply else "DRY-RUN"

    existing_labels = {l["name"] for l in gl.list_all("/labels")}
    for label in data["labels"]:
        if label["name"] in existing_labels:
            continue
        print(f"[{mode}] label: {label['name']}")
        if apply:
            gl.request("POST", "/labels", body=label)

    milestones = {m["title"]: m["id"] for m in gl.list_all("/milestones")}
    for ms in data["milestones"]:
        if ms["title"] in milestones:
            continue
        print(f"[{mode}] milestone: {ms['title']}")
        if apply:
            milestones[ms["title"]] = gl.request("POST", "/milestones", body=ms)["id"]

    existing_issues = {i["title"]: i["iid"] for i in gl.list_all("/issues", {"scope": "all"})}
    for issue in data["issues"]:
        if issue["title"] in existing_issues:
            print(f"[ok] já existe #{existing_issues[issue['title']]}: {issue['title']}")
            continue
        print(f"[{mode}] issue ref #{issue['ref']}: {issue['title']}")
        if apply:
            created = gl.request("POST", "/issues", body={
                "title": issue["title"],
                "description": issue_body(issue),
                "labels": ",".join(issue["labels"]),
                "milestone_id": milestones.get(issue["milestone"]),
            })
            if created["iid"] != issue["ref"]:
                print(f"  aviso: criada como #{created['iid']} (ref local #{issue['ref']})")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--markdown", action="store_true", help="imprime o backlog em Markdown")
    group.add_argument("--apply", action="store_true", help="cria os itens no GitLab")
    args = parser.parse_args()

    data = load_backlog()
    if args.markdown:
        sys.stdout.write(render_markdown(data))
        return
    try:
        sync(data, args.apply)
    except urllib.error.HTTPError as err:
        sys.exit(f"Erro GitLab {err.code}: {err.read().decode(errors='replace')}")


if __name__ == "__main__":
    main()
