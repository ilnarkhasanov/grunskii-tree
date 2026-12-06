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

    uvicorn.run("api.main:app", host="127.0.0.1", port=8000)
