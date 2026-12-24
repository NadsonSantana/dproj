/** Data AAAA-MM-DD do Redmine como dd/mm. */
export function dataCurta(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
}
