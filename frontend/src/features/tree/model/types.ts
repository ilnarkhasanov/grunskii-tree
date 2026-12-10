export type Sex = "male" | "female" | "unknown";

export type DateQualifier = "exact" | "about" | "before" | "after";

export interface PartialDate {
  year: number;
  month?: number | null;
  day?: number | null;
  qualifier?: DateQualifier;
  original_text?: string | null;
}

export interface Tree {
  id: string;
  title: string;
  session_person_id: string;
}

export interface Person {
  id: string;
  tree_id: string;
  first_name: string;
  last_name: string;
  patronymic: string;
  birth_date: PartialDate | null;
  death_date: PartialDate | null;
  life_status: "unknown" | "living" | "deceased";
  biography: string;
  notes: string;
  photo_url: string | null;
  sex: Sex;
}

export interface ParentChildRelationship {
  id: string;
  tree_id: string;
  kind: "parent_child";
  parent_id: string;
  child_id: string;
  parentage: "biological" | "adoptive" | "foster" | "unknown";
}

export interface PartnerRelationship {
  id: string;
  tree_id: string;
  kind: "partner";
  person_a_id: string;
  person_b_id: string;
  partnership: "married" | "unmarried" | "divorced" | "unknown";
}

export type Relationship = ParentChildRelationship | PartnerRelationship;

export interface TreeGraph {
  tree: Tree;
  people: Person[];
  relationships: Relationship[];
}
