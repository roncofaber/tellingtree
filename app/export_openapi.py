"""Print the OpenAPI schema of the API: the frontend types are generated from it."""

import json

from app.main import app

if __name__ == "__main__":
    print(json.dumps(app.openapi()))
