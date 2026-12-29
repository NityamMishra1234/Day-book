from fastapi import FastAPI

app = FastAPI(
    title = "Kaam Kaaj",
    description = "Kaam Kaaj is a platform that provides ai agents for all the works that can be automated company with the workers that you own.",
    version="0.1.0"
)

@app.get("/")
async def root():
    return {"application": "Welcome to Kaam Kaaj!",
            "status" : "running"
    }

@app.get("/health")
async def health():
    return {"status": "healthy"}