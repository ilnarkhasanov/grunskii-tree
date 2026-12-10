import type {
  ParentChildRelationship,
  PartnerRelationship,
  Person,
  Relationship,
  TreeGraph,
} from "../model/types";

export const TEST_TREE_ID = "00000000-0000-4000-8000-000000000001";

const person = (
  id: string,
  data: Partial<Person> & Pick<Person, "first_name" | "last_name">,
): Person => ({
  id,
  tree_id: TEST_TREE_ID,
  first_name: data.first_name,
  last_name: data.last_name,
  patronymic: data.patronymic ?? "",
  birth_date: data.birth_date ?? null,
  death_date: data.death_date ?? null,
  life_status: data.life_status ?? "unknown",
  biography: data.biography ?? "",
  notes: data.notes ?? "",
  photo_url: data.photo_url ?? null,
  sex: data.sex ?? "unknown",
});

const people: Person[] = [
  person("10000000-0000-4000-8000-000000000001", {
    first_name: "Виктор",
    last_name: "Морозов",
    birth_date: { year: 1941 },
    death_date: { year: 2018 },
    life_status: "deceased",
    sex: "male",
  }),
  person("10000000-0000-4000-8000-000000000002", {
    first_name: "Галина",
    last_name: "Морозова",
    birth_date: { year: 1945 },
    death_date: { year: 2021 },
    life_status: "deceased",
    sex: "female",
    notes:
      "Любила семейные встречи, старые фотографии и яблочный пирог по бабушкиному рецепту.",
  }),
  person("10000000-0000-4000-8000-000000000003", {
    first_name: "Павел",
    last_name: "Соколов",
    birth_date: { year: 1943 },
    death_date: { year: 2009 },
    life_status: "deceased",
    sex: "male",
  }),
  person("10000000-0000-4000-8000-000000000004", {
    first_name: "Лидия",
    last_name: "Соколова",
    birth_date: { year: 1947 },
    life_status: "living",
    sex: "female",
  }),
  person("10000000-0000-4000-8000-000000000005", {
    first_name: "Александр",
    last_name: "Морозов",
    birth_date: { year: 1968 },
    life_status: "living",
    sex: "male",
  }),
  person("10000000-0000-4000-8000-000000000006", {
    first_name: "Елена",
    last_name: "Морозова",
    birth_date: { year: 1971 },
    life_status: "living",
    sex: "female",
  }),
  person("10000000-0000-4000-8000-000000000007", {
    first_name: "Анна",
    last_name: "Морозова",
    birth_date: { year: 1995 },
    life_status: "living",
    sex: "female",
  }),
  person("10000000-0000-4000-8000-000000000008", {
    first_name: "Михаил",
    last_name: "Морозов",
    birth_date: { year: 1999 },
    life_status: "living",
    sex: "male",
  }),
];

type RelationshipInput =
  | Omit<ParentChildRelationship, "id" | "tree_id">
  | Omit<PartnerRelationship, "id" | "tree_id">;

const relationship = (id: string, value: RelationshipInput): Relationship =>
  ({ id, tree_id: TEST_TREE_ID, ...value }) as Relationship;

const relationships: Relationship[] = [
  relationship("20000000-0000-4000-8000-000000000001", {
    kind: "partner",
    person_a_id: people[0].id,
    person_b_id: people[1].id,
    partnership: "married",
  }),
  relationship("20000000-0000-4000-8000-000000000002", {
    kind: "partner",
    person_a_id: people[2].id,
    person_b_id: people[3].id,
    partnership: "married",
  }),
  relationship("20000000-0000-4000-8000-000000000003", {
    kind: "parent_child",
    parent_id: people[0].id,
    child_id: people[4].id,
    parentage: "biological",
  }),
  relationship("20000000-0000-4000-8000-000000000004", {
    kind: "parent_child",
    parent_id: people[1].id,
    child_id: people[4].id,
    parentage: "biological",
  }),
  relationship("20000000-0000-4000-8000-000000000005", {
    kind: "parent_child",
    parent_id: people[2].id,
    child_id: people[5].id,
    parentage: "biological",
  }),
  relationship("20000000-0000-4000-8000-000000000006", {
    kind: "parent_child",
    parent_id: people[3].id,
    child_id: people[5].id,
    parentage: "biological",
  }),
  relationship("20000000-0000-4000-8000-000000000007", {
    kind: "partner",
    person_a_id: people[4].id,
    person_b_id: people[5].id,
    partnership: "married",
  }),
  relationship("20000000-0000-4000-8000-000000000008", {
    kind: "parent_child",
    parent_id: people[4].id,
    child_id: people[6].id,
    parentage: "biological",
  }),
  relationship("20000000-0000-4000-8000-000000000009", {
    kind: "parent_child",
    parent_id: people[5].id,
    child_id: people[6].id,
    parentage: "biological",
  }),
  relationship("20000000-0000-4000-8000-000000000010", {
    kind: "parent_child",
    parent_id: people[4].id,
    child_id: people[7].id,
    parentage: "biological",
  }),
  relationship("20000000-0000-4000-8000-000000000011", {
    kind: "parent_child",
    parent_id: people[5].id,
    child_id: people[7].id,
    parentage: "biological",
  }),
];

export const testTreeGraph: TreeGraph = {
  tree: {
    id: TEST_TREE_ID,
    title: "Грунское древо",
    session_person_id: people[4].id,
  },
  people,
  relationships,
};
