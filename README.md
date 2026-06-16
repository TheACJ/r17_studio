# Creator Card API — R17 Backend Engineering Assessment

A RESTful microservice built with Node.js and Express that implements the **Creator Card** system. The service allows creators to publish digital rate cards with configurable access control.

**Live API:** `https://r17-studio.onrender.com`

---

## Endpoints

All endpoints are at the root of the base URL — no versioning prefix.

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/creator-cards` | Create a new creator card |
| `GET` | `/creator-cards/:slug` | Retrieve a creator card by slug |
| `DELETE` | `/creator-cards/:slug` | Soft-delete a creator card |

---

## Quick Start (Local)

### Prerequisites
- Node.js v16+
- MongoDB instance (local or Atlas)

### Setup

```bash
git clone https://github.com/TheACJ/r17_studio.git
cd r17_studio
npm install
```

Copy `.env.example` to `.env` and configure:

```env
MONGODB_URI=mongodb://localhost:27017/creator-cards
PORT=3000
```

Start the server:

```bash
node bootstrap.js
```

Server will be available at `http://localhost:3000`.

---

## API Reference

### POST `/creator-cards` — Create a Creator Card

**Request Body:**

```json
{
  "title": "Ada's Design Services",
  "description": "Premium design rates",
  "slug": "ada-designs",
  "creator_reference": "crt_q1w2e3r4t5y6u7i",
  "status": "published",
  "access_type": "public",
  "links": [
    { "title": "Portfolio", "url": "https://ada.design" }
  ],
  "service_rates": {
    "currency": "USD",
    "rates": [
      { "name": "Logo Design", "description": "Custom logo", "amount": 500 }
    ]
  }
}
```

**Success Response (200):**

```json
{
  "status": "success",
  "message": "Creator Card Created Successfully.",
  "data": {
    "id": "01KV878KQVPF6B8ANJ7DSF730P",
    "title": "Ada's Design Services",
    "slug": "ada-designs",
    "creator_reference": "crt_q1w2e3r4t5y6u7i",
    "status": "published",
    "access_type": "public",
    "links": [{ "title": "Portfolio", "url": "https://ada.design" }],
    "service_rates": {
      "currency": "USD",
      "rates": [{ "name": "Logo Design", "description": "Custom logo", "amount": 500 }]
    },
    "created": 1781613743867,
    "updated": 1781613743867,
    "deleted": null
  }
}
```

---

### GET `/creator-cards/:slug` — Retrieve a Creator Card

```bash
# Public card
curl https://r17-studio.onrender.com/creator-cards/ada-designs

# Private card (requires access code)
curl "https://r17-studio.onrender.com/creator-cards/ada-designs?access_code=A1B2C3"
```

**Success Response (200):**

```json
{
  "status": "success",
  "message": "Creator Card Retrieved Successfully.",
  "data": {
    "id": "01KV878KQVPF6B8ANJ7DSF730P",
    "title": "Ada's Design Services",
    "slug": "ada-designs",
    "creator_reference": "crt_q1w2e3r4t5y6u7i",
    "status": "published",
    "access_type": "public",
    "links": [],
    "service_rates": { "currency": "USD", "rates": [] },
    "created": 1781613743867,
    "updated": 1781613743867,
    "deleted": null
  }
}
```

> `access_code` is **never** included in retrieval responses.

---

### DELETE `/creator-cards/:slug` — Delete a Creator Card

```bash
curl -X DELETE https://r17-studio.onrender.com/creator-cards/ada-designs \
  -H "Content-Type: application/json" \
  -d '{"creator_reference": "crt_q1w2e3r4t5y6u7i"}'
```

**Success Response (200):** Returns the deleted card in creation response format, with `deleted` set to the deletion timestamp.

---

## Business Rules & Error Codes

| Code | HTTP | Condition |
|------|------|-----------|
| `SL02` | 400 | Provided slug is already taken |
| `AC01` | 400 | `access_code` is required when `access_type` is `private` |
| `AC05` | 400 | `access_code` cannot be set on public cards |
| `NF01` | 404 | Card not found, or card has been deleted |
| `NF02` | 404 | Card exists but is in `draft` status |
| `AC03` | 403 | Private card requested without an `access_code` |
| `AC04` | 403 | Private card requested with an incorrect `access_code` |

**Error Response Format:**

```json
{
  "status": "error",
  "message": "Slug is already taken",
  "code": "SL02"
}
```

**Field validation failures** return HTTP `400` with code `SPCL_VALIDATION`.

---

## Slug Behaviour

- If no `slug` is provided, one is auto-generated from the `title` (e.g. `"Ada's Designs"` → `ada-s-designs`).
- If the auto-generated slug already exists, a 6-character random suffix is appended (e.g. `ada-s-designs-x7f2kp`).
- Custom slugs must be unique — duplicate custom slugs return `SL02`.

---

## Access Control

- `access_type: "public"` — card is readable by anyone with the slug.
- `access_type: "private"` — card requires a 6-character alphanumeric `access_code` query parameter on retrieval.
- **No authentication** is required to call any endpoint (no API keys, no bearer tokens).

---

## Architecture

This implementation follows the R17 template's layered architecture:

```
Request → Endpoint → Service → Repository → MongoDB
```

| Layer | Location | Responsibility |
|-------|----------|---------------|
| Endpoints | `endpoints/creator-cards/` | HTTP routing, thin orchestration |
| Services | `services/creator-cards/` | All business logic and validation |
| Repository | `repository/creator-card/` | Database access via `repositoryFactory` |
| Messages | `messages/creator-card.js` | Centralised error/response strings |
| Model | `models/creator-card.js` | Mongoose schema definition |

**Key implementation details:**
- All validation is done at the **service layer** using the VSL validator (`@app-core/validator`).
- Database operations use the framework's `repositoryFactory` — no raw Mongoose model calls in services.
- Error messages are never hardcoded — all strings come from `messages/creator-card.js`.
- Soft deletion is implemented manually (`deleted: null` for active, `deleted: <timestamp>` for deleted) — `paranoid: true` was not used as it conflicts with the `deleted: null` requirement.
- All service functions follow the `async function (serviceData, options = {})` signature with a single `return result` exit point.

---

## Deployment

- **Platform:** Render (auto-deploy from GitHub `master` branch)
- **Start command:** `node bootstrap.js` (from `Procfile`)
- **Environment variables required:** `MONGODB_URI`, `PORT`
