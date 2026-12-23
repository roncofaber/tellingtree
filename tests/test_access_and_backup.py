"""Regressions in tree access, shared places, notifications, search and ZIP backups."""

import json

import pytest

from app.core.security import create_access_token

API = "/api/v1"


@pytest.fixture
def other(make_user):
    return make_user(
        email="other@example.com", username="other", password="Password123"
    )


@pytest.fixture
def other_headers(other):
    return {"Authorization": f"Bearer {create_access_token(str(other.id))}"}


@pytest.fixture
def tree_id(client, auth_headers):
    return client.post(f"{API}/trees", headers=auth_headers, json={"name": "T"}).json()[
        "id"
    ]


def test_previous_owner_keeps_admin_access_after_transfer(
    client, auth_headers, other, other_headers, tree_id
):
    client.post(
        f"{API}/trees/{tree_id}/members",
        headers=auth_headers,
        json={"username": "other", "role": "viewer"},
    )
    client.put(
        f"{API}/trees/{tree_id}/transfer",
        headers=auth_headers,
        json={"new_owner_id": str(other.id)},
    )

    assert client.get(f"{API}/trees/{tree_id}", headers=auth_headers).status_code == 200
    members = client.get(f"{API}/trees/{tree_id}/members", headers=other_headers).json()
    assert {m["username"]: m["role"] for m in members} == {
        "testuser": "admin",
        "other": "owner",
    }
    roles = [
        client.get(f"{API}/trees/{tree_id}", headers=h).json()["role"]
        for h in (auth_headers, other_headers)
    ]
    assert roles == ["admin", "owner"]


def test_other_users_cannot_change_places_or_links_of_a_tree(
    client, auth_headers, other_headers, tree_id
):
    place = client.post(
        f"{API}/places", headers=auth_headers, json={"display_name": "Home"}
    ).json()["id"]
    person = client.post(
        f"{API}/trees/{tree_id}/persons",
        headers=auth_headers,
        json={"given_name": "A", "birth_place_id": place},
    ).json()["id"]
    story = client.post(
        f"{API}/trees/{tree_id}/stories",
        headers=auth_headers,
        json={"title": "S", "person_ids": [person]},
    ).json()["id"]
    foreign = client.post(
        f"{API}/trees", headers=other_headers, json={"name": "X"}
    ).json()["id"]

    assert (
        client.delete(f"{API}/places/{place}", headers=other_headers).status_code == 403
    )
    assert (
        client.put(
            f"{API}/places/{place}", headers=other_headers, json={"lat": 0}
        ).status_code
        == 403
    )
    assert (
        client.delete(
            f"{API}/trees/{foreign}/stories/{story}/persons/{person}",
            headers=other_headers,
        ).status_code
        == 404
    )


def test_search_and_system_notifications_respond(
    client, auth_headers, other, other_headers, tree_id
):
    client.post(
        f"{API}/trees/{tree_id}/stories",
        headers=auth_headers,
        json={"title": "Summer of 62"},
    )
    found = client.get(f"{API}/trees/{tree_id}/search?q=summer", headers=auth_headers)
    assert [r["label"] for r in found.json()] == ["Summer of 62"]

    client.put(f"{API}/admin/users/{other.id}/approve", headers=auth_headers)
    assert len(client.get(f"{API}/notifications", headers=other_headers).json()) == 1


def test_infant_death_known_only_by_year_is_accepted(client, auth_headers, tree_id):
    person = {"given_name": "A", "birth_date": "1900-05-10", "death_date": "1900-01-01"}
    url = f"{API}/trees/{tree_id}/persons"
    assert client.post(url, headers=auth_headers, json=person).status_code == 422
    person["death_date_precision"] = "year"
    assert client.post(url, headers=auth_headers, json=person).status_code == 201


def test_zip_backup_round_trip(client, auth_headers, tree_id):
    base = f"{API}/trees/{tree_id}"
    person = client.post(
        f"{base}/persons", headers=auth_headers, json={"given_name": "A"}
    ).json()["id"]
    media = client.post(
        f"{base}/media",
        headers=auth_headers,
        files={"file": ("Grandma..png", b"x", "image/png")},
    ).json()["id"]
    content = json.dumps(
        {
            "root": {
                "children": [
                    {"type": "mention", "personId": person},
                    {"type": "image", "mediaId": media, "treeId": tree_id},
                ]
            }
        }
    )
    client.post(
        f"{base}/stories",
        headers=auth_headers,
        json={"title": "rich", "content": content},
    )
    client.post(
        f"{base}/stories",
        headers=auth_headers,
        json={"title": "plain", "content": "Just text"},
    )

    backup = client.get(f"{base}/export/zip", headers=auth_headers).content
    response = client.post(
        f"{API}/import/zip", headers=auth_headers, files={"file": ("b.zip", backup)}
    )
    done = json.loads(response.text.strip().split("\n")[-1])
    assert (done["phase"], done["errors"]) == ("done", [])

    restored = client.get(
        f"{API}/trees/{done['tree_slug']}", headers=auth_headers
    ).json()["id"]
    base = f"{API}/trees/{restored}"
    stories = {
        s["title"]: client.get(
            f"{base}/stories/{s['id']}", headers=auth_headers
        ).json()["content"]
        for s in client.get(f"{base}/stories", headers=auth_headers).json()["items"]
    }
    assert stories["plain"] == "Just text"
    mention, image = json.loads(stories["rich"])["root"]["children"]
    assert (
        mention["personId"]
        == client.get(f"{base}/persons", headers=auth_headers).json()["items"][0]["id"]
    )
    assert (
        image["mediaId"]
        == client.get(f"{base}/media", headers=auth_headers).json()[0]["id"]
    )
    assert image["treeId"] == restored

    broken = client.post(
        f"{API}/import/zip", headers=auth_headers, files={"file": ("b.zip", b"no")}
    )
    assert json.loads(broken.text.strip().split("\n")[-1])["phase"] == "error"
