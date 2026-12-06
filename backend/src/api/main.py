from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from api.router import router


def create_app() -> FastAPI:
    app = FastAPI()

    app.include_router(router)
    return app


app = create_app()


def run() -> None:
    import uvicorn

    uvicorn.run("api.main:app", host="0.0.0.0", port=8000)
