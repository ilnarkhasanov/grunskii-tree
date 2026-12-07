import type { PartialDate, Person } from "../model/types";

export function getFullName(person: Person): string {
  return (
    [person.first_name, person.patronymic, person.last_name]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(" ") || "Без имени"
  );
}

export function getInitials(person: Person): string {
  const initials = [person.first_name, person.last_name]
    .map((part) => part.trim().charAt(0).toUpperCase())
    .filter(Boolean)
    .join("");

  return initials || "?";
}

function formatYear(date: PartialDate | null): string | null {
  if (!date) return null;

  const prefix =
    date.qualifier === "about"
      ? "ок. "
      : date.qualifier === "before"
        ? "до "
        : date.qualifier === "after"
          ? "после "
          : "";

  return `${prefix}${date.year}`;
}

export function getLifeYears(person: Person): string {
  const birth = formatYear(person.birth_date);
  const death = formatYear(person.death_date);

  if (!birth && !death) return "Даты неизвестны";

  return `${birth ?? "?"} — ${death ?? ""}`.trim();
}

export function formatDate(date: PartialDate | null): string {
  if (!date) return "Не указана";

  const parts = [
    date.day?.toString().padStart(2, "0"),
    date.month?.toString().padStart(2, "0"),
    date.year.toString(),
  ].filter(Boolean);

  return parts.join(".");
}
