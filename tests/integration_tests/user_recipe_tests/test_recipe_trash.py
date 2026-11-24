from fastapi.testclient import TestClient

from tests.utils import api_routes
from tests.utils.factories import random_string
from tests.utils.fixture_schemas import TestUser


def test_delete_hides_recipe_and_owner_can_restore(api_client: TestClient, unique_user: TestUser):
    slug = random_string(16)
    created = api_client.post(api_routes.recipes, json={"name": slug}, headers=unique_user.token)
    assert created.status_code == 201
    slug = created.json()

    deleted = api_client.delete(f"{api_routes.recipes}/{slug}", headers=unique_user.token)
    assert deleted.status_code == 200
    assert api_client.get(f"{api_routes.recipes}/{slug}", headers=unique_user.token).status_code == 404

    trash = api_client.get(f"{api_routes.recipes}/trash", headers=unique_user.token)
    assert trash.status_code == 200
    assert slug in [recipe["slug"] for recipe in trash.json()["items"]]

    restored = api_client.post(f"{api_routes.recipes}/{slug}/restore", headers=unique_user.token)
    assert restored.status_code == 200
    assert api_client.get(f"{api_routes.recipes}/{slug}", headers=unique_user.token).status_code == 200

    unique_user.repos.recipes.delete(slug)


def test_non_owner_cannot_restore_recipe(api_client: TestClient, user_tuple: list[TestUser]):
    owner, other_user = user_tuple
    slug = random_string(16)
    created = api_client.post(api_routes.recipes, json={"name": slug}, headers=owner.token)
    assert created.status_code == 201
    slug = created.json()
    deleted = api_client.delete(f"{api_routes.recipes}/{slug}", headers=owner.token)
    assert deleted.status_code == 200

    restored = api_client.post(f"{api_routes.recipes}/{slug}/restore", headers=other_user.token)
    assert restored.status_code == 403

    owner.repos.recipes.delete(slug)
