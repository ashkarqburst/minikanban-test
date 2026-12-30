---
name: crud-feature-generator
description: Generates a complete CRUD feature (SQLAlchemy model, Pydantic schemas, FastAPI router, pytest tests, docs) for a new MiniKanban domain resource. Use when adding a resource like Comment or Label that needs standard create, read, update, delete endpoints.
---

# CRUD Feature Generator

Generate a complete CRUD feature for the MiniKanban project, including database model, API routes, validation schemas, tests, and documentation.

## Usage

Invoke this skill with a resource name and its fields:

```
Generate a CRUD feature for: <ResourceName>
Fields: <field_name>: <type>, <field_name>: <type>, ...
```

Example:
```
Generate a CRUD feature for: Comment
Fields: content: str, task_id: int, author_id: int
```

## When to Use This Skill

- Adding a new domain resource that needs standard Create, Read, Update, Delete operations (e.g., Comments, Labels, Projects, Users)
- The resource maps cleanly to a single database table
- The resource follows a typical REST lifecycle with no unusual workflow logic
- You want consistent scaffolding that matches existing project patterns (Tasks, etc.)
- You need the full stack: model, routes, schemas, tests, and docs generated together

## When NOT to Use This Skill

- **Auth endpoints** — Login, register, token refresh have unique flows that don't fit standard CRUD. Build those manually.
- **Aggregation/reporting endpoints** — Dashboards, analytics, or cross-resource queries aren't CRUD.
- **Actions or RPC-style operations** — Things like "move task to column" or "assign user" are behavioral, not resource-based.
- **Modifying existing resources** — This skill creates new resources from scratch. Use it only for net-new entities, not to alter existing models/routes.
- **Join tables or many-to-many relationships** — Association tables without their own identity (no standalone CRUD) shouldn't use this template.
- **Resources with complex business logic** — If create/update requires multi-step validation, external service calls, or event publishing, write it manually so the logic isn't buried in boilerplate.
- **Frontend-only features** — This skill targets the backend. UI components should be built separately.

## What Gets Generated

1. **Database Model** — SQLAlchemy model in `backend/app/models/<resource>.py`
2. **CRUD API Routes** — FastAPI router in `backend/app/routers/<resource>.py`
3. **Validation Schemas** — Pydantic schemas in `backend/app/schemas/<resource>.py`
4. **Tests** — pytest test file in `backend/tests/test_<resource>.py`
5. **Documentation** — Endpoint summary in `docs/<resource>.md`

## Instructions

Follow these steps in order when generating a CRUD feature:

### Step 1: Database Model

Create `backend/app/models/<resource>.py`:

```python
from __future__ import annotations

from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship

from ..database import Base


class <ResourceName>(Base):
    __tablename__ = "<resource_plural>"

    id = Column(Integer, primary_key=True, index=True)
    # Add fields based on user specification
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
```

Rules:
- One model per file.
- Always include `id`, `created_at`, `updated_at`.
- Use `ForeignKey` for relational fields.
- Export the model in `backend/app/models/__init__.py`.

### Step 2: Pydantic Schemas

Create `backend/app/schemas/<resource>.py`:

```python
from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class <Resource>Base(BaseModel):
    # Shared fields (used for create)
    pass


class <Resource>Create(<Resource>Base):
    # Fields required on creation
    pass


class <Resource>Update(BaseModel):
    # All fields optional for partial updates
    pass


class <Resource>Response(<Resource>Base):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
```

Rules:
- Separate `Create`, `Update`, and `Response` schemas.
- Use `Field(...)` for validation constraints (min_length, max_length, ge, le).
- `Update` schema: all fields `Optional` with default `None`.
- Export schemas in `backend/app/schemas/__init__.py`.

### Step 3: API Router

Create `backend/app/routers/<resource>.py`:

```python
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import <ResourceName>
from ..schemas import <Resource>Create, <Resource>Update, <Resource>Response

router = APIRouter(prefix="/api/<resource_plural>", tags=["<resource_plural>"])


@router.get("", response_model=list[<Resource>Response])
def list_<resource_plural>(skip: int = 0, limit: int = 20, db: Session = Depends(get_db)):
    return db.query(<ResourceName>).offset(skip).limit(limit).all()


@router.post("", response_model=<Resource>Response, status_code=201)
def create_<resource>(payload: <Resource>Create, db: Session = Depends(get_db)):
    obj = <ResourceName>(**payload.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.get("/{<resource>_id}", response_model=<Resource>Response)
def get_<resource>(<resource>_id: int, db: Session = Depends(get_db)):
    obj = db.query(<ResourceName>).filter(<ResourceName>.id == <resource>_id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="<ResourceName> not found")
    return obj


@router.put("/{<resource>_id}", response_model=<Resource>Response)
def update_<resource>(<resource>_id: int, payload: <Resource>Update, db: Session = Depends(get_db)):
    obj = db.query(<ResourceName>).filter(<ResourceName>.id == <resource>_id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="<ResourceName> not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(obj, key, value)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/{<resource>_id}", status_code=204)
def delete_<resource>(<resource>_id: int, db: Session = Depends(get_db)):
    obj = db.query(<ResourceName>).filter(<ResourceName>.id == <resource>_id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="<ResourceName> not found")
    db.delete(obj)
    db.commit()
    return None
```

Rules:
- Prefix: `/api/<resource_plural>`.
- Tag matches the resource plural name.
- Support `skip` and `limit` query params on list endpoint.
- Use `exclude_unset=True` for partial updates.
- Return 201 on create, 204 on delete.
- Register the router in `backend/app/main.py`.

### Step 4: Tests

Create `backend/tests/test_<resource>.py`:

```python
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

BASE_URL = "/api/<resource_plural>"


class TestCreate<ResourceName>:
    def test_create_success(self):
        payload = {/* valid fields */}
        response = client.post(BASE_URL, json=payload)
        assert response.status_code == 201
        data = response.json()
        assert data["id"] is not None
        # Assert each field matches payload

    def test_create_missing_required_field(self):
        response = client.post(BASE_URL, json={})
        assert response.status_code == 422


class TestGet<ResourceName>:
    def test_get_existing(self):
        # Create first, then retrieve
        pass

    def test_get_not_found(self):
        response = client.get(f"{BASE_URL}/99999")
        assert response.status_code == 404


class TestUpdate<ResourceName>:
    def test_partial_update(self):
        # Create, update one field, verify others unchanged
        pass

    def test_update_not_found(self):
        response = client.put(f"{BASE_URL}/99999", json={"field": "value"})
        assert response.status_code == 404


class TestDelete<ResourceName>:
    def test_delete_success(self):
        # Create, delete, verify 204
        pass

    def test_delete_not_found(self):
        response = client.delete(f"{BASE_URL}/99999")
        assert response.status_code == 404


class TestList<ResourceName>:
    def test_list_empty(self):
        response = client.get(BASE_URL)
        assert response.status_code == 200
        assert isinstance(response.json(), list)

    def test_list_pagination(self):
        response = client.get(f"{BASE_URL}?skip=0&limit=5")
        assert response.status_code == 200
```

Rules:
- Use `TestClient` from FastAPI.
- Group tests by operation using classes.
- Cover success and error paths.
- Test validation (422) for bad payloads.
- Test 404 for missing resources.

### Step 5: Documentation

Create `docs/<resource>.md`:

```markdown
# <ResourceName> API

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/<plural> | List all (paginated) |
| POST | /api/<plural> | Create new |
| GET | /api/<plural>/{id} | Get by ID |
| PUT | /api/<plural>/{id} | Update |
| DELETE | /api/<plural>/{id} | Delete |

## Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| ... | ... | ... | ... |

## Example Request

POST /api/<plural>
```json
{ ... }
```

## Example Response

```json
{ "id": 1, ... , "created_at": "...", "updated_at": "..." }
```
```

### Step 6: Wire Up

After generating all files:

1. Add model import to `backend/app/models/__init__.py`
2. Add schema imports to `backend/app/schemas/__init__.py`
3. Register router in `backend/app/main.py`:
   ```python
   from .routers.<resource> import router as <resource>_router
   app.include_router(<resource>_router)
   ```

## Checklist

Before marking complete, verify:

- [ ] Model file created and exported
- [ ] Schemas file created and exported (Create, Update, Response)
- [ ] Router file created and registered in main.py
- [ ] Test file created with full coverage of CRUD operations
- [ ] Documentation file created
- [ ] All imports wired correctly
- [ ] Code follows project conventions (type hints, relative imports, PEP 8)
