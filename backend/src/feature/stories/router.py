from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from api.contract import not_implemented
from feature.stories.schemas import (
    ModerationDecision,
    Story,
    StoryCreate,
    StoryFeed,
    StoryPage,
    StoryStatus,
    StoryUpdate,
)

router = APIRouter(prefix="/trees/{tree_id}/stories", tags=["Stories"])


@router.post("", response_model=Story, status_code=201, operation_id="submitStory")
def submit_story(tree_id: UUID, body: StoryCreate) -> Story:
    not_implemented()


@router.get("", response_model=StoryPage, operation_id="listStories")
def list_stories(
    tree_id: UUID,
    status: StoryStatus | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> StoryPage:
    not_implemented()


@router.get("/random", response_model=StoryFeed, operation_id="getRandomStory")
def random_story(
    tree_id: UUID,
    exclude_ids: Annotated[list[UUID] | None, Query(max_length=100)] = None,
) -> StoryFeed:
    not_implemented()


@router.get("/{story_id}", response_model=Story, operation_id="getStory")
def get_story(tree_id: UUID, story_id: UUID) -> Story:
    not_implemented()


@router.patch("/{story_id}", response_model=Story, operation_id="updateStory")
def update_story(tree_id: UUID, story_id: UUID, body: StoryUpdate) -> Story:
    not_implemented()


@router.post(
    "/{story_id}/moderation", response_model=Story, operation_id="moderateStory"
)
def moderate_story(tree_id: UUID, story_id: UUID, body: ModerationDecision) -> Story:
    not_implemented()
