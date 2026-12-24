// Cliente HTTP tipado da API REST do Redmine, usado somente no servidor (BFF).
// - Autentica com a chave de serviço (admin) e age em nome do usuário via X-Redmine-Switch-User (ADR-002).
// - Valida toda resposta com zod e converte falhas em erros de domínio (redmineErrors.ts, ADR-006).
// - Mudanças de status são confirmadas relendo a tarefa: o Redmine ignora transições inválidas em silêncio.
import "server-only";

import { z } from "zod";

import {
  NaoEncontradoError,
  PermissaoNegadaError,
  RedmineAutenticacaoError,
  RedmineConfigError,
  RedmineError,
  RedmineIndisponivelError,
  RespostaInvalidaError,
  TransicaoBloqueadaError,
  UsuarioRedmineInvalidoError,
  ValidacaoError,
} from "./redmineErrors";
import {
  customFieldDefinitionSchema,
  issueSchema,
  issueStatusSchema,
  membershipSchema,
  projectSchema,
  timeEntrySchema,
  trackerSchema,
  userSchema,
  validationErrorSchema,
  versionSchema,
  type Issue,
} from "./redmineSchemas";

export interface RedmineClientConfig {
  baseUrl: string;
  apiKey: string;
  /** Tempo máximo por requisição. Padrão: 10 s. */
  timeoutMs?: number;
  /** Injeção para testes. */
  fetch?: typeof fetch;
}

/** Login do Redmine em nome de quem a chamada é feita. Omitido = conta de serviço (admin). */
export interface ComoUsuario {
  asUser?: string;
}

export type IssueInclude = "journals" | "children" | "relations" | "attachments" | "watchers" | "allowed_statuses";

export interface IssueFilters {
  projectId?: number | string;
  /** Uma ou várias versões (Sprints), ou "!*" (sem Sprint); várias viram "id1|id2". */
  versionId?: number | number[] | "!*";
  trackerId?: number;
  /** id do status, ou "open" (padrão do Redmine), "closed", "*" (todos). */
  statusId?: number | "open" | "closed" | "*";
  assignedToId?: number | "me";
  /** Filtro por campo personalizado: { idDoCampo: valor }. */
  customFields?: Record<number, string>;
  sort?: string;
}

export interface CustomFieldInput {
  id: number;
  value: string | string[];
}

export interface IssueInput {
  projectId: number | string;
  trackerId: number;
  subject: string;
  description?: string;
  versionId?: number;
  assignedToId?: number;
  parentIssueId?: number;
  priorityId?: number;
  customFields?: CustomFieldInput[];
}

export type IssueUpdate = Partial<Omit<IssueInput, "projectId">> & { notes?: string };

type Query = Record<string, string | number | undefined>;

interface RequestOptions extends ComoUsuario {
  query?: Query;
  body?: unknown;
}

const PAGE_SIZE = 100;

// looseObject preserva a chave da coleção ("issues", "projects"...), validada à parte em listAll.
const pageMeta = z.looseObject({ total_count: z.number().int(), offset: z.number().int(), limit: z.number().int() });

function issueBody(input: IssueUpdate & { projectId?: number | string; statusId?: number }) {
  return {
    issue: {
      project_id: input.projectId,
      tracker_id: input.trackerId,
      status_id: input.statusId,
      subject: input.subject,
      description: input.description,
      fixed_version_id: input.versionId,
      assigned_to_id: input.assignedToId,
      parent_issue_id: input.parentIssueId,
      priority_id: input.priorityId,
      custom_fields: input.customFields,
      notes: input.notes,
    },
  };
}

export function createRedmineClient(config: RedmineClientConfig) {
  const baseUrl = config.baseUrl.replace(/\/+$/, "");
  const timeoutMs = config.timeoutMs ?? 10_000;
  const doFetch = config.fetch ?? fetch;

  async function request<S extends z.ZodType>(
    method: string,
    path: string,
    schema: S,
    options?: RequestOptions,
  ): Promise<z.infer<S>>;
  async function request(method: string, path: string, schema: null, options?: RequestOptions): Promise<void>;
  async function request(
    method: string,
    path: string,
    schema: z.ZodType | null,
    options: RequestOptions = {},
  ): Promise<unknown> {
    const url = new URL(baseUrl + path);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      "X-Redmine-API-Key": config.apiKey,
    };
    if (options.asUser) headers["X-Redmine-Switch-User"] = options.asUser;
    if (options.body !== undefined) headers["Content-Type"] = "application/json";

    let response: Response;
    try {
      response = await doFetch(url, {
        method,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
    } catch (error) {
      throw new RedmineIndisponivelError(`Falha ao conectar ao Redmine (${method} ${path})`, undefined, error);
    }

    if (!response.ok) await throwForStatus(response, path, options.asUser);
    if (schema === null) return undefined;

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new RespostaInvalidaError(path, "corpo não é JSON");
    }
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      throw new RespostaInvalidaError(path, z.prettifyError(parsed.error));
    }
    return parsed.data;
  }

  async function throwForStatus(response: Response, path: string, asUser: string | undefined): Promise<never> {
    switch (response.status) {
      case 401:
        throw new RedmineAutenticacaoError();
      case 403:
        throw new PermissaoNegadaError(path);
      case 404:
        throw new NaoEncontradoError(path);
      case 412:
        throw new UsuarioRedmineInvalidoError(asUser);
      case 422: {
        const body = validationErrorSchema.safeParse(await response.json().catch(() => null));
        throw new ValidacaoError(body.success ? body.data.errors : []);
      }
      default:
        if (response.status >= 500) {
          throw new RedmineIndisponivelError(`Redmine respondeu ${response.status} em ${path}`, response.status);
        }
        throw new RedmineError("INESPERADO", `Resposta ${response.status} inesperada em ${path}`, response.status);
    }
  }

  /** Percorre todas as páginas de uma coleção (limite de 100 itens por página no Redmine). */
  async function listAll<T extends z.ZodType>(
    path: string,
    key: string,
    item: T,
    options: RequestOptions = {},
  ): Promise<z.infer<T>[]> {
    const itemsSchema = z.array(item);
    const items: z.infer<T>[] = [];
    let offset = 0;
    for (;;) {
      const page = await request("GET", path, pageMeta, {
        ...options,
        query: { ...options.query, offset, limit: PAGE_SIZE },
      });
      const parsed = itemsSchema.safeParse(page[key]);
      if (!parsed.success) throw new RespostaInvalidaError(path, z.prettifyError(parsed.error));
      const batch = parsed.data;
      items.push(...batch);
      offset += batch.length;
      if (batch.length === 0 || offset >= page.total_count) return items;
    }
  }

  async function getIssue(id: number, include: IssueInclude[] = [], options: ComoUsuario = {}): Promise<Issue> {
    const data = await request("GET", `/issues/${id}.json`, z.object({ issue: issueSchema }), {
      ...options,
      query: { include: include.length ? include.join(",") : undefined },
    });
    return data.issue;
  }

  async function listIssueStatuses() {
    const data = await request("GET", "/issue_statuses.json", z.object({ issue_statuses: z.array(issueStatusSchema) }));
    return data.issue_statuses;
  }

  return {
    /** Usuário efetivo da chamada (útil para confirmar o mapeamento sessão → login). */
    async getCurrentUser(options: ComoUsuario = {}) {
      const data = await request("GET", "/users/current.json", z.object({ user: userSchema }), options);
      return data.user;
    },

    /**
     * Ids dos projetos em que o usuário é membro. listProjects devolve também os projetos
     * públicos alheios, que as telas não devem mostrar.
     */
    async getMyProjectIds(options: ComoUsuario = {}): Promise<Set<number>> {
      const data = await request(
        "GET",
        "/users/current.json",
        z.object({ user: z.object({ memberships: z.array(z.object({ project: z.object({ id: z.number().int() }) })) }) }),
        { ...options, query: { include: "memberships" } },
      );
      return new Set(data.user.memberships.map((m) => m.project.id));
    },

    /** Usuários ativos. Exige a conta de serviço (admin): não aceita asUser. */
    listUsers() {
      return listAll("/users.json", "users", userSchema, { query: { status: 1 } });
    },

    listProjects(options: ComoUsuario = {}) {
      return listAll("/projects.json", "projects", projectSchema, options);
    },

    listIssueStatuses,

    async listTrackers() {
      const data = await request("GET", "/trackers.json", z.object({ trackers: z.array(trackerSchema) }));
      return data.trackers;
    },

    /** Exige a conta de serviço (admin): não aceita asUser. */
    async listCustomFields() {
      const data = await request(
        "GET",
        "/custom_fields.json",
        z.object({ custom_fields: z.array(customFieldDefinitionSchema) }),
      );
      return data.custom_fields;
    },

    async listVersions(projectId: number | string, options: ComoUsuario = {}) {
      const data = await request(
        "GET",
        `/projects/${encodeURIComponent(projectId)}/versions.json`,
        z.object({ versions: z.array(versionSchema) }),
        options,
      );
      return data.versions;
    },

    listMemberships(projectId: number | string, options: ComoUsuario = {}) {
      return listAll(`/projects/${encodeURIComponent(projectId)}/memberships.json`, "memberships", membershipSchema, options);
    },

    listIssues(filters: IssueFilters = {}, options: ComoUsuario = {}) {
      const query: Query = {
        project_id: filters.projectId,
        fixed_version_id: Array.isArray(filters.versionId) ? filters.versionId.join("|") : filters.versionId,
        tracker_id: filters.trackerId,
        status_id: filters.statusId,
        assigned_to_id: filters.assignedToId,
        sort: filters.sort,
      };
      for (const [fieldId, value] of Object.entries(filters.customFields ?? {})) {
        query[`cf_${fieldId}`] = value;
      }
      return listAll("/issues.json", "issues", issueSchema, { ...options, query });
    },

    getIssue,

    async createIssue(input: IssueInput, options: ComoUsuario = {}): Promise<Issue> {
      const data = await request("POST", "/issues.json", z.object({ issue: issueSchema }), {
        ...options,
        body: issueBody(input),
      });
      return data.issue;
    },

    /** Atualiza campos da tarefa. Para mudar o status, use changeIssueStatus. */
    updateIssue(id: number, input: IssueUpdate, options: ComoUsuario = {}): Promise<void> {
      return request("PUT", `/issues/${id}.json`, null, { ...options, body: issueBody(input) });
    },

    /**
     * Move a tarefa para outro status respeitando o workflow do usuário.
     * 1. lê allowed_statuses como o usuário; se o destino não estiver lá, falha sem escrever;
     * 2. envia o PUT;
     * 3. relê a tarefa: o Redmine responde 204 mesmo quando ignora a transição, então só a
     *    releitura confirma a mudança.
     * @throws TransicaoBloqueadaError quando o workflow não permite a transição.
     */
    async changeIssueStatus(
      id: number,
      statusId: number,
      options: ComoUsuario & { notes?: string },
    ): Promise<Issue> {
      const before = await getIssue(id, ["allowed_statuses"], options);
      if (before.status.id === statusId) return before;

      // allowed_statuses inclui o status atual; para a mensagem interessam só os destinos.
      const allowed = (before.allowed_statuses ?? []).filter((s) => s.id !== before.status.id);
      const target = allowed.find((s) => s.id === statusId);
      if (!target) {
        // Só no caminho de erro: busca o nome do status pedido para a mensagem ao usuário.
        const nome = (await listIssueStatuses().catch(() => [])).find((s) => s.id === statusId)?.name;
        throw new TransicaoBloqueadaError(id, before.status.name, nome ?? `#${statusId}`, allowed.map((s) => s.name));
      }

      await request("PUT", `/issues/${id}.json`, null, {
        asUser: options.asUser,
        body: { issue: { status_id: statusId, notes: options.notes } },
      });

      const after = await getIssue(id, [], options);
      if (after.status.id !== statusId) {
        throw new TransicaoBloqueadaError(id, after.status.name, target.name, allowed.map((s) => s.name));
      }
      return after;
    },

    listTimeEntries(
      filters: { projectId?: number | string; userId?: number; issueId?: number; from?: string; to?: string } = {},
      options: ComoUsuario = {},
    ) {
      return listAll("/time_entries.json", "time_entries", timeEntrySchema, {
        ...options,
        query: {
          project_id: filters.projectId,
          user_id: filters.userId,
          issue_id: filters.issueId,
          from: filters.from,
          to: filters.to,
        },
      });
    },
  };
}

export type RedmineClient = ReturnType<typeof createRedmineClient>;

let shared: RedmineClient | undefined;

/** Cliente configurado por REDMINE_URL e REDMINE_API_KEY (apenas variáveis de servidor). */
export function getRedmineClient(): RedmineClient {
  if (shared) return shared;
  const baseUrl = process.env.REDMINE_URL;
  const apiKey = process.env.REDMINE_API_KEY;
  if (!baseUrl || !apiKey) {
    throw new RedmineConfigError("Defina REDMINE_URL e REDMINE_API_KEY no ambiente do servidor");
  }
  shared = createRedmineClient({ baseUrl, apiKey });
  return shared;
}
