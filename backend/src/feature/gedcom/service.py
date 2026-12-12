"""Import the supported GEDCOM subset without inventing missing facts."""

import re
from collections import deque
from dataclasses import dataclass, field
from uuid import UUID, uuid4

from pydantic import ValidationError

from feature.gedcom.schemas import GedcomImport, ImportWarning
from feature.people.schemas import DateQualifier, PartialDate, Person, Sex
from feature.relationships.schemas import Parentage, ParentChild, Partner, Relationship
from feature.trees.schemas import Tree, TreeGraph
from feature.trees.service import save_graph

QUALIFIERS: dict[str | None, DateQualifier] = {
    None: "exact",
    "ABT": "about",
    "BEF": "before",
    "AFT": "after",
}
SEXES: dict[str, Sex] = {"M": "male", "F": "female"}
PARENTAGES: dict[str, Parentage] = {
    "birth": "biological",
    "adopted": "adoptive",
    "foster": "foster",
}


class InvalidGedcom(ValueError):
    pass


@dataclass
class Node:
    tag: str
    value: str = ""
    xref: str | None = None
    children: list["Node"] = field(default_factory=list)

    def identifier(self) -> str:
        if not self.xref:
            raise InvalidGedcom("Individuals and families require identifiers.")
        return self.xref

    def all(self, tag: str) -> list["Node"]:
        return [node for node in self.children if node.tag == tag]

    def get(self, tag: str) -> "Node":
        return next(iter(self.all(tag)), Node(tag))


def _records(data: bytes) -> list[Node]:
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise InvalidGedcom("Only UTF-8 GEDCOM files are supported.") from exc
    if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]", text):
        raise InvalidGedcom("GEDCOM contains forbidden control characters.")
    records: list[Node] = []
    stack: list[Node] = []
    for number, line in enumerate(text.splitlines(), 1):
        match = re.fullmatch(r"(\d+) (?:(@[^@\s]+@) )?([A-Z_][A-Z_0-9]*)(?: (.*))?", line)
        if not match:
            raise InvalidGedcom(f"Invalid GEDCOM syntax on line {number}.")
        level, xref, tag, value = match.groups()
        depth = int(level)
        if depth > len(stack):
            raise InvalidGedcom(f"Invalid level on line {number}.")
        node = Node(tag, value or "", xref)
        if depth == 0:
            records.append(node)
        else:
            stack[depth - 1].children.append(node)
        stack[depth:] = [node]
    if not records or records[0].tag != "HEAD" or records[-1].tag != "TRLR":
        raise InvalidGedcom("A GEDCOM header and trailer are required.")
    if any(r.tag in {"HEAD", "TRLR"} for r in records[1:-1]) or records[-1].children:
        raise InvalidGedcom("Unexpected header or trailer.")
    version = records[0].get("GEDC").get("VERS").value
    if version != "5.5.1" and not re.fullmatch(r"7\.0(?:\.\d+)?", version):
        raise InvalidGedcom("Supported GEDCOM versions are 5.5.1 and 7.0.")
    if records[0].get("CHAR").value not in {"", "UTF-8"}:
        raise InvalidGedcom("Only UTF-8 GEDCOM files are supported.")
    return records


def _date(value: str) -> PartialDate | None:
    if not value:
        return None
    match = re.fullmatch(r"(?:(ABT|BEF|AFT) )?(?:(\d{1,2}) )?(?:([A-Z]{3}) )?(\d{1,4})", value)
    if not match:
        raise InvalidGedcom("Unsupported date.")
    qualifier, day, month, year = match.groups()
    months = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split()
    try:
        return PartialDate(
            year=int(year),
            month=months.index(month) + 1 if month else None,
            day=int(day) if day else None,
            qualifier=QUALIFIERS[qualifier],
            original_text=value,
        )
    except (ValueError, ValidationError) as exc:
        raise InvalidGedcom("Invalid date.") from exc


def _relationships(records: list[Node], people: dict[str, Person]) -> list[Relationship]:
    families = {r.identifier(): r for r in records if r.tag == "FAM"}
    parentage: dict[tuple[str, str], Parentage] = {}
    for record in records:
        if record.tag == "INDI":
            for link in record.all("FAMC") + record.all("FAMS"):
                family = families.get(link.value)
                tags = {"CHIL"} if link.tag == "FAMC" else {"HUSB", "WIFE"}
                if family is None or not any(
                    n.tag in tags and n.value == record.xref for n in family.children
                ):
                    raise InvalidGedcom("Inconsistent individual-to-family reference.")
            for link in record.all("FAMC"):
                if link.value not in families:
                    raise InvalidGedcom("An individual references an unknown family.")
                parentage[record.identifier(), link.value] = PARENTAGES.get(
                    link.get("PEDI").value.lower(), "unknown"
                )
    result: list[Relationship] = []
    partners: set[tuple[UUID, UUID]] = set()
    ancestry: set[tuple[UUID, UUID, Parentage]] = set()
    edges: dict[UUID, list[UUID]] = {p.id: [] for p in people.values()}
    indegree = {p.id: 0 for p in people.values()}
    for family in families.values():
        parents = family.all("HUSB") + family.all("WIFE")
        children = family.all("CHIL")
        if len({c.value for c in children}) != len(children):
            raise InvalidGedcom("Duplicate family child reference.")
        for link in parents + children:
            if link.value not in people:
                raise InvalidGedcom("A family references an unknown individual.")
        if len({p.value for p in parents}) != len(parents):
            raise InvalidGedcom("Duplicate or self partner link.")
        if len(parents) > 2:
            raise InvalidGedcom("A family has multiple HUSB or WIFE entries.")
        if len(parents) == 2:
            a, b = sorted(people[p.value].id for p in parents)
            if (a, b) in partners:
                raise InvalidGedcom("Duplicate partner link.")
            partners.add((a, b))
            result.append(
                Partner(
                    id=uuid4(),
                    tree_id=people[parents[0].value].tree_id,
                    kind="partner",
                    person_a_id=a,
                    person_b_id=b,
                    partnership="divorced"
                    if family.all("DIV")
                    else ("married" if family.all("MARR") else "unknown"),
                )
            )
        for parent in parents:
            for child in children:
                parent_id, child_id = people[parent.value].id, people[child.value].id
                kind = parentage.get((child.value, family.identifier()), "unknown")
                key = (parent_id, child_id, kind)
                if parent_id == child_id or key in ancestry:
                    raise InvalidGedcom("Self or duplicate ancestry link.")
                ancestry.add(key)
                edges[parent_id].append(child_id)
                indegree[child_id] += 1
                result.append(
                    ParentChild(
                        id=uuid4(),
                        tree_id=people[parent.value].tree_id,
                        kind="parent_child",
                        parent_id=parent_id,
                        child_id=child_id,
                        parentage=kind,
                    )
                )
    ready = deque(key for key, count in indegree.items() if count == 0)
    visited = 0
    while ready:
        visited += 1
        for child_id in edges[ready.popleft()]:
            indegree[child_id] -= 1
            if indegree[child_id] == 0:
                ready.append(child_id)
    if visited != len(people):
        raise InvalidGedcom("Ancestry contains a cycle.")
    return result


def _note(node: Node) -> str:
    text = node.value
    for child in node.children:
        if child.tag in {"CONT", "CONC"}:
            text += ("\n" if child.tag == "CONT" else "") + child.value
    return text


def _warnings(records: list[Node]) -> list[ImportWarning]:
    supported = {
        "INDI": {"NAME", "SEX", "BIRT", "DEAT", "NOTE", "FAMC", "FAMS"},
        "NAME": {"GIVN", "SURN"},
        "BIRT": {"DATE"},
        "DEAT": {"DATE"},
        "NOTE": {"CONT", "CONC"},
        "FAMC": {"PEDI"},
        "FAM": {"HUSB", "WIFE", "CHIL", "MARR", "DIV"},
    }
    warnings = []
    for record in records:
        if record.tag in {"HEAD", "TRLR"}:
            continue
        pending = [(record, record.tag in {"INDI", "FAM"})]
        while pending:
            node, accepted = pending.pop()
            if not accepted:
                warnings.append(
                    ImportWarning(
                        code="unsupported_tag",
                        record_id=record.xref,
                        message=f"{node.tag} data was not imported.",
                    )
                )
                continue
            for child in node.children:
                pending.append((child, child.tag in supported.get(node.tag, set())))
    return warnings


def parse_gedcom(data: bytes, title: str) -> tuple[TreeGraph, list[ImportWarning]]:
    records = _records(data)
    tree_id = uuid4()
    people = {}
    warnings = _warnings(records)
    identifiers = set()
    for record in records:
        if record.xref:
            if record.xref in identifiers:
                raise InvalidGedcom("Duplicate record identifier.")
            identifiers.add(record.xref)
        if record.tag != "INDI":
            continue
        dates = {}
        for tag, field_name in [("BIRT", "birth_date"), ("DEAT", "death_date")]:
            value = record.get(tag).get("DATE").value
            try:
                dates[field_name] = _date(value)
            except InvalidGedcom:
                dates[field_name] = None
                warnings.append(
                    ImportWarning(
                        code="unsupported_date",
                        record_id=record.xref,
                        message=f"{tag} date could not be represented: {value[:200]}",
                    )
                )
        name = record.get("NAME").value.split("/")
        try:
            people[record.identifier()] = Person(
                id=uuid4(),
                tree_id=tree_id,
                first_name=record.get("NAME").get("GIVN").value or name[0].strip(),
                last_name=record.get("NAME").get("SURN").value
                or (name[1].strip() if len(name) > 1 else ""),
                notes="\n".join(_note(n) for n in record.all("NOTE")),
                sex=SEXES.get(record.get("SEX").value, "unknown"),
                life_status="deceased" if record.all("DEAT") else "unknown",
                birth_date=dates["birth_date"],
                death_date=dates["death_date"],
            )
        except ValidationError as exc:
            raise InvalidGedcom("Individual fields exceed supported limits.") from exc
    if not people:
        raise InvalidGedcom("At least one individual is required.")
    tree = Tree(id=tree_id, title=title, session_person_id=next(iter(people.values())).id)
    return TreeGraph(
        tree=tree,
        people=list(people.values()),
        relationships=_relationships(records, people),
    ), warnings


def import_file(data: bytes, title: str) -> GedcomImport:
    graph, warnings = parse_gedcom(data, title)
    save_graph(graph)
    return GedcomImport(
        tree=graph.tree,
        people_count=len(graph.people),
        relationships_count=len(graph.relationships),
        warnings=warnings,
    )
