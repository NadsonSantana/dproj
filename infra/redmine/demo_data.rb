# frozen_string_literal: true

# Dados de demonstração para o MVP da coordenação (Etapa 3): dois projetos de clientes,
# Sprints em situações diferentes, tarefas espalhadas pela esteira e membros alocados em
# mais de um projeto. Requer dproj_setup.rb aplicado antes (status, papéis, campos).
# Idempotente: projetos que já existem não são alterados.
#
# Uso:
#   docker compose exec redmine bundle exec rails runner /dproj-setup/demo_data.rb

def log(msg) = puts("[dproj-demo] #{msg}")

# Sem SMTP no ambiente local: não tenta enviar notificações das tarefas criadas.
ActionMailer::Base.perform_deliveries = false
Rails.logger.level = :warn
User.current = User.find_by!(login: 'admin')
role = Role.all.index_by(&:name)
status = IssueStatus.all.index_by(&:name)
tracker = Tracker.all.index_by(&:name)
field = IssueCustomField.all.index_by(&:name)
cliente = ProjectCustomField.find_by!(name: 'Cliente')
normal = IssuePriority.default || IssuePriority.first

USERS = {
  'ana.dtec' => %w[Ana Souza], 'bruno.dtec' => %w[Bruno Lima], 'carla.dtec' => %w[Carla Reis],
  'diego.trainee' => %w[Diego Alves], 'paula.pm' => %w[Paula Nunes]
}.freeze
USERS.each do |login, (first, last)|
  next if User.exists?(login: login)

  u = User.new(login: login, firstname: first, lastname: last, mail: "#{login}@dproj.local")
  u.password = u.password_confirmation = SecureRandom.hex(24)
  u.save!
end
users = User.where(login: USERS.keys + %w[coord.demo pm.demo dev.demo trainee.demo bot-integracoes]).index_by(&:login)

PROJECTS = [
  {
    identifier: 'site-clinica-vida', name: 'Site Institucional — Clínica Vida', cliente: 'Clínica Vida',
    members: { 'coord.demo' => 'Diretor/Coordenador DPROJ', 'pm.demo' => 'Product Manager (PM)',
               'ana.dtec' => 'Dev DTEC', 'dev.demo' => 'Dev DTEC', 'trainee.demo' => 'Trainee' },
    sprints: [['Sprint 02', -10, 'closed'], ['Sprint 03', 5, 'open']],
    issues: [
      ['História / Funcionalidade', 'Página inicial com agenda de consultas', 'Concluído', 'ana.dtec', 5, %w[Next.js TypeScript]],
      ['História / Funcionalidade', 'Formulário de agendamento online', 'Em QA (DPROJ)', 'ana.dtec', 8, %w[Next.js TypeScript]],
      ['Design / UX', 'Layout da página de especialidades', 'Aguardando Merge (PM)', 'dev.demo', 3, %w[Figma Next.js]],
      ['Tarefa Técnica', 'Integração com API de convênios', 'Em Desenvolvimento (DTEC)', 'dev.demo', 8, %w[Node.js TypeScript]],
      ['História / Funcionalidade', 'Blog de saúde com CMS', 'Em Code Review', 'trainee.demo', 5, %w[Next.js WordPress]],
      ['Bug / Reprovação QA', 'Data do agendamento aparece em UTC', 'A Fazer', 'ana.dtec', 2, %w[Next.js]],
      ['História / Funcionalidade', 'Área do paciente (login)', 'Backlog', nil, 13, %w[Next.js NestJS]]
    ]
  },
  {
    identifier: 'app-eventos-atletica', name: 'App de Eventos — Atlética Computação', cliente: 'Atlética Computação',
    members: { 'coord.demo' => 'Diretor/Coordenador DPROJ', 'paula.pm' => 'Product Manager (PM)',
               'ana.dtec' => 'Dev DTEC', 'bruno.dtec' => 'Dev DTEC', 'carla.dtec' => 'Dev DTEC',
               'diego.trainee' => 'Trainee' },
    sprints: [['Sprint 01', -2, 'open']],
    issues: [
      ['História / Funcionalidade', 'Cadastro de eventos', 'Concluído', 'bruno.dtec', 5, %w[Flutter Firebase]],
      ['História / Funcionalidade', 'Venda de ingressos com QR Code', 'Em Desenvolvimento (DTEC)', 'bruno.dtec', 13, %w[Flutter Node.js]],
      ['História / Funcionalidade', 'Check-in na portaria', 'Em Desenvolvimento (DTEC)', 'carla.dtec', 8, %w[Flutter]],
      ['Bug / Reprovação QA', 'App fecha ao abrir notificação', 'Em Desenvolvimento (DTEC)', 'ana.dtec', 3, %w[Flutter]],
      ['Bug / Reprovação QA', 'Ingresso duplicado em pagamento repetido', 'A Fazer', 'carla.dtec', 5, %w[Node.js]],
      ['Bug / Reprovação QA', 'Fuso horário errado na lista de eventos', 'Em QA (DPROJ)', 'diego.trainee', 2, %w[Flutter]],
      ['Design / UX', 'Telas de perfil do atleta', 'A Fazer', 'diego.trainee', 3, %w[Figma]]
    ]
  }
].freeze

PROJECTS.each do |spec|
  if Project.exists?(identifier: spec[:identifier])
    log "#{spec[:identifier]} já existe; mantido"
    next
  end

  project = Project.new(identifier: spec[:identifier], name: spec[:name], is_public: false)
  project.trackers = Tracker.all
  project.enabled_module_names = Setting.default_projects_modules
  project.custom_field_values = { cliente.id.to_s => spec[:cliente] }
  project.save!

  spec[:members].merge('bot-integracoes' => 'Integração (bot)').each do |login, role_name|
    Member.create!(project: project, principal: users.fetch(login), role_ids: [role.fetch(role_name).id])
  end

  versions = spec[:sprints].map do |name, days, state|
    Version.create!(project: project, name: name, effective_date: Date.current + days, status: 'open')
  end
  current = versions.last

  spec[:issues].each_with_index do |(tracker_name, subject, status_name, assignee, points, stack), index|
    issue = Issue.new(project: project, tracker: tracker.fetch(tracker_name), subject: subject,
                      author: users['coord.demo'], priority: normal, fixed_version: current,
                      assigned_to: assignee && users.fetch(assignee))
    issue.custom_field_values = {
      field['Story Points'].id.to_s => points.to_s,
      field['Stack'].id.to_s => stack & field['Stack'].possible_values,
      field['Link Figma'].id.to_s => (tracker_name == 'Design / UX' ? 'https://www.figma.com/design/exemplo' : '')
    }
    issue.due_date = current.effective_date - (index % 3) if status_name != 'Backlog'
    issue.save!
    # Posiciona a tarefa direto na etapa da esteira, sem passar pelo workflow. update_all porque
    # update_columns logo após o save! de uma tarefa nova não persiste o status no Redmine 6.1.
    Issue.where(id: issue.id).update_all(status_id: status.fetch(status_name).id,
                                         closed_on: status.fetch(status_name).is_closed ? Time.current : nil)
  end

  # Sprints passadas fechadas só depois de receber as tarefas
  spec[:sprints].zip(versions).each { |(_, _, state), version| version.update!(status: state) }
  log "#{spec[:identifier]}: #{spec[:issues].size} tarefas em #{current.name}"
end

log 'concluído'
