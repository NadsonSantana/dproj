# frozen_string_literal: true

# Configura o Redmine para a esteira da DPROJ: API REST, status, trackers, papéis,
# workflow e campos personalizados. Idempotente: pode ser executado várias vezes e
# sincroniza permissões e transições com o que está definido aqui.
#
# Uso:
#   docker compose exec redmine bundle exec rails runner /dproj-setup/dproj_setup.rb
#   docker compose exec -e SEED_DEMO=1 redmine bundle exec rails runner /dproj-setup/dproj_setup.rb
#
# SEED_DEMO=1 cria também um projeto, uma Sprint e usuários de demonstração (um por papel).
# Referência: docs/SETUP_REDMINE.md e docs/adr/ADR-005-modelagem-workflow-e-custom-fields-redmine.md

def log(msg) = puts("[dproj-setup] #{msg}")

STATUSES = [
  ['Backlog', false],
  ['A Fazer', false],
  ['Em Desenvolvimento (DTEC)', false],
  ['Em Code Review', false],
  ['Em QA (DPROJ)', false],
  ['Aguardando Merge (PM)', false],
  ['Concluído', true],
  ['Cancelado', true]
].freeze

TRACKERS = ['História / Funcionalidade', 'Tarefa Técnica', 'Design / UX', 'Bug / Reprovação QA'].freeze

BASE_PERMISSIONS = %i[
  view_issues add_issue_notes edit_own_issue_notes view_issue_watchers
  view_time_entries log_time edit_own_time_entries
  save_queries view_calendar view_gantt
].freeze
TRAINEE_PERMISSIONS = (BASE_PERMISSIONS + %i[edit_issues]).freeze
DEV_PERMISSIONS = (TRAINEE_PERMISSIONS + %i[add_issues manage_issue_relations manage_subtasks add_issue_watchers]).freeze
PM_PERMISSIONS = (DEV_PERMISSIONS + %i[
  manage_versions copy_issues delete_issues edit_issue_notes edit_time_entries
  view_private_notes set_notes_private delete_issue_watchers
]).freeze
COORD_PERMISSIONS = (PM_PERMISSIONS + %i[manage_members edit_project manage_categories manage_public_queries import_issues]).freeze
BOT_PERMISSIONS = %i[view_issues edit_issues add_issue_notes].freeze

ROLES = {
  'Diretor/Coordenador DPROJ' => { permissions: COORD_PERMISSIONS, assignable: true },
  'Product Manager (PM)' => { permissions: PM_PERMISSIONS, assignable: true },
  'Dev DTEC' => { permissions: DEV_PERMISSIONS, assignable: true },
  'Trainee' => { permissions: TRAINEE_PERMISSIONS, assignable: true },
  'Integração (bot)' => { permissions: BOT_PERMISSIONS, assignable: false }
}.freeze

OPEN = STATUSES.reject { |_, closed| closed }.map(&:first).freeze

# Transições [de, para] por papel. "Concluído" só é alcançável pelo PM, a partir de
# "Aguardando Merge (PM)". A UI apenas reflete o que o Redmine permite (allowed_statuses).
COORD_TRANSITIONS = [
  ['Backlog', 'A Fazer'], ['A Fazer', 'Backlog'],
  ['Em QA (DPROJ)', 'Aguardando Merge (PM)'],   # QA aprovado
  ['Em QA (DPROJ)', 'Em Desenvolvimento (DTEC)'], # QA reprovado
  ['Aguardando Merge (PM)', 'Em QA (DPROJ)'],
  ['Cancelado', 'Backlog']
].concat((OPEN - ['Cancelado']).map { |s| [s, 'Cancelado'] }).freeze

DEV_TRANSITIONS = [
  ['A Fazer', 'Em Desenvolvimento (DTEC)'],
  ['Em Desenvolvimento (DTEC)', 'A Fazer'],
  ['Em Desenvolvimento (DTEC)', 'Em Code Review'],
  ['Em Code Review', 'Em Desenvolvimento (DTEC)'],
  ['Em Code Review', 'Em QA (DPROJ)']
].freeze

TRANSITIONS = {
  'Diretor/Coordenador DPROJ' => COORD_TRANSITIONS,
  'Product Manager (PM)' => COORD_TRANSITIONS + [
    ['Aguardando Merge (PM)', 'Concluído'],
    ['Concluído', 'Em QA (DPROJ)'] # reabertura
  ],
  'Dev DTEC' => DEV_TRANSITIONS,
  'Trainee' => DEV_TRANSITIONS.reject { |_, to| to == 'Em QA (DPROJ)' }, # code review aprovado por Dev
  'Integração (bot)' => [
    ['Em Desenvolvimento (DTEC)', 'Em Code Review'], # Merge Request aberto
    ['Em Code Review', 'Em QA (DPROJ)']              # Merge Request aprovado
  ]
}.freeze

STACK_OPTIONS = [
  'Next.js', 'React', 'React Native', 'Flutter', 'TypeScript', 'Node.js', 'NestJS',
  'Laravel', 'PHP', 'Python', 'Django', 'WordPress', 'PostgreSQL', 'MySQL', 'Docker', 'Figma'
].freeze

# Sem SMTP no ambiente local: não tenta enviar notificações.
ActionMailer::Base.perform_deliveries = false
Rails.logger.level = :warn

ActiveRecord::Base.transaction do
  # 1. Configurações gerais
  Setting.rest_api_enabled = '1'
  Setting.login_required = '1'
  Setting.default_language = 'pt-BR'
  Setting.host_name = ENV.fetch('REDMINE_HOST_NAME', 'localhost:8080')
  Setting.text_formatting = 'common_mark'
  Setting.default_projects_public = '0'
  Setting.default_projects_modules = %w[issue_tracking time_tracking calendar gantt]
  log 'API REST habilitada, login obrigatório, idioma pt-BR'

  admin = User.find_by!(login: 'admin')
  if (password = ENV['REDMINE_ADMIN_PASSWORD']).present?
    admin.password = admin.password_confirmation = password
    admin.must_change_passwd = false
    admin.save!
    log 'senha do admin aplicada a partir de REDMINE_ADMIN_PASSWORD'
  end

  # 2. Enumerações exigidas para criar tarefas e registrar horas
  [['Baixa', false], ['Normal', true], ['Alta', false], ['Urgente', false]].each do |name, default|
    IssuePriority.find_or_create_by!(name: name) { |p| p.is_default = default }
  end
  [['Desenvolvimento', true], ['Design', false], ['QA', false], ['Reunião', false], ['Gestão', false]].each do |name, default|
    TimeEntryActivity.find_or_create_by!(name: name) { |a| a.is_default = default }
  end

  # 3. Status e trackers
  status = STATUSES.to_h do |name, closed|
    s = IssueStatus.find_or_initialize_by(name: name)
    s.is_closed = closed
    s.save!
    [name, s]
  end
  trackers = TRACKERS.to_h do |name|
    t = Tracker.find_or_initialize_by(name: name)
    t.default_status = status['Backlog']
    t.save!
    [name, t]
  end
  Setting.default_projects_tracker_ids = trackers.values.map { |t| t.id.to_s }
  log "#{status.size} status e #{trackers.size} trackers sincronizados"

  # 4. Papéis
  roles = ROLES.to_h do |name, attrs|
    r = Role.find_or_initialize_by(name: name)
    r.permissions = attrs[:permissions]
    r.assignable = attrs[:assignable]
    r.issues_visibility = 'all'
    r.users_visibility = 'all'
    r.time_entries_visibility = 'all'
    r.save!
    [name, r]
  end
  log "#{roles.size} papéis sincronizados"

  # 5. Workflow (substitui as transições destes papéis nestes trackers)
  WorkflowTransition.where(role_id: roles.values.map(&:id), tracker_id: trackers.values.map(&:id)).delete_all
  count = 0
  TRANSITIONS.each do |role_name, pairs|
    trackers.each_value do |tracker|
      pairs.each do |from, to|
        WorkflowTransition.create!(role: roles[role_name], tracker: tracker,
                                   old_status: status.fetch(from), new_status: status.fetch(to))
        count += 1
      end
    end
  end
  log "#{count} transições de workflow criadas"

  # 6. Campos personalizados
  issue_fields = {
    'Story Points' => { field_format: 'int', is_filter: true },
    'Link Figma' => { field_format: 'link' },
    'Link Swagger/API' => { field_format: 'link' },
    'Link Merge Request GitLab' => { field_format: 'link', is_filter: true },
    'Stack' => { field_format: 'list', multiple: true, possible_values: STACK_OPTIONS, is_filter: true }
  }
  issue_fields.each do |name, attrs|
    cf = IssueCustomField.find_or_initialize_by(name: name)
    cf.assign_attributes(attrs.merge(is_for_all: true, visible: true))
    cf.trackers = trackers.values
    cf.save!
  end
  ProjectCustomField.find_or_initialize_by(name: 'Cliente').tap do |cf|
    cf.assign_attributes(field_format: 'string', visible: true, is_filter: true)
    cf.save!
  end
  log "#{issue_fields.size} campos de tarefa e 1 campo de projeto sincronizados"

  # 7. Usuário técnico para integrações (webhooks); atua via X-Redmine-Switch-User
  User.find_or_initialize_by(login: 'bot-integracoes').tap do |u|
    if u.new_record?
      u.assign_attributes(firstname: 'Bot', lastname: 'Integrações', mail: 'bot-integracoes@dproj.local')
      u.password = u.password_confirmation = SecureRandom.hex(24)
      u.save!
      log 'usuário bot-integracoes criado'
    end
  end

  # 8. Dados de demonstração (opcional)
  if ENV['SEED_DEMO'] == '1'
    project = Project.find_or_initialize_by(identifier: 'demo-dproj')
    if project.new_record?
      project.assign_attributes(name: 'Projeto Demonstração', is_public: false)
      project.trackers = trackers.values
      project.enabled_module_names = Setting.default_projects_modules
      project.save!
    end
    Version.find_or_create_by!(project: project, name: 'Sprint 01') { |v| v.effective_date = Date.current + 14 }

    demo_users = {
      'coord.demo' => 'Diretor/Coordenador DPROJ',
      'pm.demo' => 'Product Manager (PM)',
      'dev.demo' => 'Dev DTEC',
      'trainee.demo' => 'Trainee',
      'bot-integracoes' => 'Integração (bot)'
    }
    demo_users.each do |login, role_name|
      user = User.find_or_initialize_by(login: login)
      if user.new_record?
        user.assign_attributes(firstname: login.split('.').first.capitalize, lastname: 'Demo', mail: "#{login}@dproj.local")
        user.password = user.password_confirmation = SecureRandom.hex(24)
        user.save!
      end
      next if Member.exists?(project: project, user: user)

      Member.create!(project: project, principal: user, role_ids: [roles[role_name].id])
    end
    log "projeto demo-dproj, Sprint 01 e #{demo_users.size} membros de demonstração prontos"
  end
end

log 'concluído'
