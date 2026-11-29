#!/usr/bin/env python3
"""Valida a API REST do Redmine local contra as regras da DPROJ.

Pré-requisitos: ambiente no ar (docker compose up -d) e setup aplicado com dados de
demonstração (SEED_DEMO=1). Lê REDMINE_URL, REDMINE_API_KEY e CORS_ALLOWED_ORIGIN do .env.

Uso: python3 scripts/redmine/validate_api.py
Cria tarefas no projeto demo-dproj a cada execução. Sai com código 1 se algo falhar.
"""

import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def load_env():
    env = {}
    for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            env[key.strip()] = value.strip()
    return env


ENV = load_env()
BASE = ENV.get("REDMINE_URL", "http://localhost:8080").rstrip("/")
KEY = ENV.get("REDMINE_API_KEY", "")
results = []


def call(method, path, user=None, body=None, key=KEY, headers=None):
    req = urllib.request.Request(BASE + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None)
    req.add_header("Content-Type", "application/json")
    if key:
        req.add_header("X-Redmine-API-Key", key)
    if user:
        req.add_header("X-Redmine-Switch-User", user)
    for name, value in (headers or {}).items():
        req.add_header(name, value)
    try:
        with urllib.request.urlopen(req) as resp:
            raw = resp.read()
            return resp.status, (json.loads(raw) if raw.strip() else None), dict(resp.headers)
    except urllib.error.HTTPError as err:
        raw = err.read()
        try:
            data = json.loads(raw) if raw.strip() else None
        except json.JSONDecodeError:
            data = raw.decode(errors="replace")[:200]
        return err.code, data, dict(err.headers)


def check(name, ok, detail=""):
    results.append(ok)
    print(f"  {'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""))


def main():
    if not KEY:
        sys.exit("REDMINE_API_KEY vazio no .env (ver docs/SETUP_REDMINE.md)")

    print("Autenticação")
    code, data, _ = call("GET", "/users/current.json")
    check("chave de API do admin aceita", code == 200 and data["user"].get("admin") is True, f"HTTP {code}")
    code, _, _ = call("GET", "/projects.json", key="")
    check("sem chave: acesso negado (login obrigatório)", code == 401, f"HTTP {code}")
    code, _, _ = call("GET", "/users/current.json", user="usuario-inexistente")
    check("Switch-User com login inexistente retorna 412", code == 412, f"HTTP {code}")
    code, data, _ = call("GET", "/users/current.json", user="dev.demo")
    check("Switch-User executa como o usuário informado", code == 200 and data["user"]["login"] == "dev.demo")

    print("Metadados")
    _, data, _ = call("GET", "/issue_statuses.json")
    status = {s["name"]: s["id"] for s in data["issue_statuses"]}
    check("8 status da esteira", len(status) == 8, ", ".join(status))
    _, data, _ = call("GET", "/trackers.json")
    tracker = {t["name"]: t["id"] for t in data["trackers"]}
    check("4 trackers", len(tracker) == 4)
    _, data, _ = call("GET", "/custom_fields.json")
    fields = {f["name"]: f["id"] for f in data["custom_fields"]}
    expected = {"Story Points", "Link Figma", "Link Swagger/API", "Link Merge Request GitLab", "Stack", "Cliente"}
    check("campos personalizados", expected <= set(fields), ", ".join(sorted(fields)))
    code, _, _ = call("GET", "/custom_fields.json", user="pm.demo")
    check("custom_fields.json exige admin (PM recebe 403)", code == 403, f"HTTP {code}")
    _, data, _ = call("GET", "/projects/demo-dproj/versions.json")
    sprint = next(v["id"] for v in data["versions"] if v["name"] == "Sprint 01")

    def status_of(issue_id):
        return call("GET", f"/issues/{issue_id}.json")[1]["issue"]["status"]["name"]

    def move(issue_id, user, to):
        code, data, _ = call("PUT", f"/issues/{issue_id}.json", user=user,
                             body={"issue": {"status_id": status[to]}})
        return code, data, status_of(issue_id)

    print("Workflow")
    code, data, _ = call("POST", "/issues.json", user="dev.demo", body={"issue": {
        "project_id": "demo-dproj", "tracker_id": tracker["História / Funcionalidade"],
        "subject": "Validação da esteira DPROJ", "fixed_version_id": sprint,
        "custom_fields": [{"id": fields["Story Points"], "value": "5"},
                          {"id": fields["Stack"], "value": ["Next.js", "TypeScript"]}]}})
    check("Dev cria tarefa na Sprint com Story Points e Stack", code == 201, f"HTTP {code}")
    issue = data["issue"]["id"]
    check("tarefa nasce em Backlog", data["issue"]["status"]["name"] == "Backlog")

    for user, to in [("coord.demo", "A Fazer"), ("dev.demo", "Em Desenvolvimento (DTEC)"),
                     ("dev.demo", "Em Code Review"), ("dev.demo", "Em QA (DPROJ)")]:
        code, _, now = move(issue, user, to)
        check(f"{user}: -> {to}", code == 204 and now == to, f"HTTP {code}, status {now}")

    _, data, _ = call("GET", f"/issues/{issue}.json?include=allowed_statuses", user="dev.demo")
    allowed = [s["name"] for s in data["issue"].get("allowed_statuses", [])]
    check("allowed_statuses do Dev em QA não inclui Concluído", "Concluído" not in allowed, ", ".join(allowed))

    code, data, now = move(issue, "dev.demo", "Concluído")
    check("Dev NÃO conclui (transição inválida)", now == "Em QA (DPROJ)",
          f"HTTP {code}, resposta {data}, status {now}")
    invalid_transition = {"code": code, "body": data}

    code, _, now = move(issue, "coord.demo", "Aguardando Merge (PM)")
    check("Coordenação aprova QA -> Aguardando Merge (PM)", code == 204 and now == "Aguardando Merge (PM)")
    code, _, now = move(issue, "coord.demo", "Concluído")
    check("Coordenação NÃO conclui", now == "Aguardando Merge (PM)", f"HTTP {code}")
    _, data, _ = call("GET", f"/issues/{issue}.json?include=allowed_statuses", user="pm.demo")
    allowed = [s["name"] for s in data["issue"].get("allowed_statuses", [])]
    check("allowed_statuses do PM inclui Concluído", "Concluído" in allowed, ", ".join(allowed))
    code, _, now = move(issue, "pm.demo", "Concluído")
    check("PM conclui", code == 204 and now == "Concluído", f"HTTP {code}")

    _, data, _ = call("GET", f"/issues/{issue}.json?include=journals")
    last = data["issue"]["journals"][-1]
    check("journal registra o PM como autor (auditoria via Switch-User)", last["user"]["name"].startswith("Pm"),
          last["user"]["name"])
    check("tarefa concluída fica fechada", data["issue"].get("closed_on") is not None)

    print("Integração (bot)")
    _, data, _ = call("POST", "/issues.json", user="dev.demo", body={"issue": {
        "project_id": "demo-dproj", "tracker_id": tracker["Tarefa Técnica"], "subject": "Validação do bot"}})
    bot_issue = data["issue"]["id"]
    move(bot_issue, "coord.demo", "A Fazer")
    move(bot_issue, "dev.demo", "Em Desenvolvimento (DTEC)")
    code, _, now = move(bot_issue, "bot-integracoes", "Em Code Review")
    check("bot: MR aberto -> Em Code Review", code == 204 and now == "Em Code Review", f"HTTP {code}")
    code, _, now = move(bot_issue, "bot-integracoes", "Em QA (DPROJ)")
    check("bot: MR aprovado -> Em QA (DPROJ)", code == 204 and now == "Em QA (DPROJ)", f"HTTP {code}")
    code, _, now = move(bot_issue, "bot-integracoes", "Aguardando Merge (PM)")
    check("bot NÃO aprova QA", now == "Em QA (DPROJ)", f"HTTP {code}")
    code, _, _ = call("POST", "/issues.json", user="bot-integracoes", body={"issue": {
        "project_id": "demo-dproj", "tracker_id": tracker["Tarefa Técnica"], "subject": "não deveria existir"}})
    check("bot NÃO cria tarefas", code == 403, f"HTTP {code}")

    print("CORS (proxy)")
    origin = ENV.get("CORS_ALLOWED_ORIGIN", "http://localhost:3001")
    code, _, headers = call("OPTIONS", "/issues.json", key="", headers={
        "Origin": origin, "Access-Control-Request-Method": "PUT",
        "Access-Control-Request-Headers": "x-redmine-api-key,x-redmine-switch-user"})
    allow_headers = headers.get("Access-Control-Allow-Headers", "")
    check("preflight da origem liberada", code == 204 and headers.get("Access-Control-Allow-Origin") == origin
          and "X-Redmine-Switch-User" in allow_headers, f"HTTP {code}")
    code, _, headers = call("OPTIONS", "/issues.json", key="", headers={
        "Origin": "http://evil.example", "Access-Control-Request-Method": "GET"})
    check("origem não liberada não recebe Allow-Origin", "Access-Control-Allow-Origin" not in headers)

    print(f"\nTransição inválida observada: HTTP {invalid_transition['code']} {invalid_transition['body']}")
    print(f"{sum(results)}/{len(results)} verificações passaram")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
