from fastapi import APIRouter

from feature.gedcom.router import router as gedcom_router
from feature.people.router import router as people_router
from feature.relationships.router import router as relationships_router
from feature.stories.router import router as stories_router
from feature.trees.router import router as trees_router

router = APIRouter()
# Static /trees/import must precede /trees/{tree_id}.
for feature_router in (
    gedcom_router,
    trees_router,
    people_router,
    relationships_router,
    stories_router,
):
    router.include_router(feature_router)
