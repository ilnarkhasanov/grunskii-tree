from pathlib import Path

import pytest

from feature.gedcom import service


def gedcom(body):
    return ("0 HEAD\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8\n" + body + "\n0 TRLR\n").encode()


def test_import_people_with_partial_dates():
    graph, warnings = service.parse_gedcom(
        gedcom("0 @I1@ INDI\n1 NAME Ada /Example/\n1 SEX F\n1 BIRT\n2 DATE ABT FEB 1900"), "Example"
    )
    person = graph.people[0]
    assert graph.tree.session_person_id == person.id
    assert person.tree_id == graph.tree.id
    assert (person.first_name, person.last_name, person.sex) == ("Ada", "Example", "female")
    assert person.birth_date.model_dump() == {
        "year": 1900,
        "month": 2,
        "day": None,
        "qualifier": "about",
        "original_text": "ABT FEB 1900",
    }
    assert warnings == []


def test_family_links_preserve_adoption_and_normalize_partners():
    graph, _ = service.parse_gedcom(
        gedcom(
            "0 @P1@ INDI\n0 @P2@ INDI\n0 @C@ INDI\n1 FAMC @F@\n2 PEDI adopted\n"
            "0 @F@ FAM\n1 HUSB @P1@\n1 WIFE @P2@\n1 CHIL @C@\n1 MARR Y"
        ),
        "Family",
    )
    assert len(graph.relationships) == 3
    parents = [r for r in graph.relationships if r.kind == "parent_child"]
    assert len(parents) == 2
    assert all(r.parentage == "adoptive" for r in parents)
    partner = next(r for r in graph.relationships if r.kind == "partner")
    assert partner.person_a_id < partner.person_b_id
    assert partner.partnership == "married"
    assert all(r.tree_id == graph.tree.id for r in graph.relationships)


@pytest.mark.parametrize(
    "body",
    [
        "0 @I@ INDI\n0 @I@ INDI",
        "0 @I@ INDI\n0 @F@ FAM\n1 HUSB @MISSING@",
        "0 @I@ INDI\n0 @F@ FAM\n1 HUSB @I@\n1 CHIL @I@",
        "0 @A@ INDI\n0 @B@ INDI\n0 @F@ FAM\n1 HUSB @A@\n1 CHIL @B@\n"
        "0 @G@ FAM\n1 HUSB @B@\n1 CHIL @A@",
        "0 @A@ INDI\n0 @B@ INDI\n0 @F@ FAM\n1 HUSB @A@\n1 WIFE @B@\n"
        "0 @G@ FAM\n1 HUSB @B@\n1 WIFE @A@",
    ],
)
def test_invalid_graph_rejected(body):
    with pytest.raises(service.InvalidGedcom):
        service.parse_gedcom(gedcom(body), "Invalid")


def test_unsupported_date_warns_without_inventing_precision():
    graph, warnings = service.parse_gedcom(
        gedcom("0 @I@ INDI\n1 BIRT\n2 DATE BET 1900 AND 1902"), "Dates"
    )
    assert graph.people[0].birth_date is None
    assert warnings[0].code == "unsupported_date"
    assert warnings[0].record_id == "@I@"


@pytest.mark.parametrize(
    "data",
    [
        b"",
        b"0 HEAD\n0 TRLR",
        b"0 HEAD\n2 GEDC\n0 TRLR",
        gedcom("0 @I@ INDI").replace(b"5.5.1", b"4.0"),
        gedcom("0 @I@ INDI").replace(b"UTF-8", b"ANSEL"),
        gedcom("0 @I@ INDI\n0 TRLR\n0 @J@ INDI"),
        gedcom("0 @I@ INDI\n1 NAME Bad\x00Name"),
    ],
)
def test_invalid_structure_version_or_encoding(data):
    with pytest.raises(service.InvalidGedcom):
        service.parse_gedcom(data, "Invalid")


def test_notes_names_and_skipped_fields_are_visible():
    graph, warnings = service.parse_gedcom(
        gedcom(
            "0 @I@ INDI\n1 NAME Fallback /Name/\n2 GIVN Ada\n2 SURN Example\n"
            "1 NOTE First\n2 CONT Second\n2 CONC part\n1 OCCU Engineer\n1 DEAT Y"
        ),
        "Example",
    )
    person = graph.people[0]
    assert (person.first_name, person.last_name) == ("Ada", "Example")
    assert person.notes == "First\nSecondpart"
    assert person.life_status == "deceased"
    assert any(w.code == "unsupported_tag" and w.record_id == "@I@" for w in warnings)


def test_gedcom7_bom_and_unknown_life_status():
    data = b"\xef\xbb\xbf" + gedcom("0 @I@ INDI").replace(b"5.5.1", b"7.0")
    graph, _ = service.parse_gedcom(data, "Example")
    assert graph.people[0].life_status == "unknown"


@pytest.mark.parametrize(
    "body",
    [
        "0 @I@ INDI\n1 FAMC @F@\n0 @F@ FAM",
        "0 @I@ INDI\n1 FAMS @MISSING@",
        "0 @I@ INDI\n0 @F@ FAM\n1 CHIL @I@\n1 CHIL @I@",
    ],
)
def test_inconsistent_family_references_rejected(body):
    with pytest.raises(service.InvalidGedcom):
        service.parse_gedcom(gedcom(body), "Invalid")


def test_tree_gedcom_fixture_contains_expected_people_and_relationships():
    gedcom_file = Path(__file__).with_name("tree.ged")
    graph, _ = service.parse_gedcom(gedcom_file.read_bytes(), "Fixture tree")

    people = {
        (
            person.first_name,
            person.last_name,
            person.birth_date.year if person.birth_date else None,
            person.birth_date.month if person.birth_date else None,
            person.birth_date.day if person.birth_date else None,
        ): person
        for person in graph.people
    }
    father = people[("Анатолий", "Ростилов", 1971, 6, 1)]
    mother = people[("Инна", "Грунская", 1975, 4, 17)]
    child = people[("Алексей", "Грунский мяу", 2003, 4, 3)]

    assert graph.tree.session_person_id == child.id
    assert frozenset((father.id, mother.id)) in {
        frozenset((relationship.person_a_id, relationship.person_b_id))
        for relationship in graph.relationships
        if relationship.kind == "partner"
    }
    assert {
        (relationship.parent_id, relationship.child_id)
        for relationship in graph.relationships
        if relationship.kind == "parent_child"
    } >= {(father.id, child.id), (mother.id, child.id)}
