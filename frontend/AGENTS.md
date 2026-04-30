# 🏨 Uburwe Document Control System (UDCS) — Project Overview

## 📌 Project Description

We are building a **private document management system** for **Uburwe Grand Hotel**.

The system is designed to:

* Store and organize documents
* Control who can access documents
* Require approval before documents are published
* Allow users to request access to restricted documents

This is **not a simple file storage system** — it includes **verification workflows and permission control**.

---

## 🎯 Core Features

### 1. Document Upload with Verification

* Users with upload permission can upload documents (PDF, images, etc.)
* Uploaded documents are **NOT immediately visible**
* Every document goes through a **verification step**

Document lifecycle:

```
UPLOAD → PENDING → APPROVED → AVAILABLE
```

---

### 2. Document Status

Each document has a status:

* `PENDING` → waiting for approval
* `APPROVED` → visible in system
* `REJECTED` → not accessible

Only **APPROVED documents** are visible to normal users.

---

### 3. Categories (Multi-Category)

* Documents can belong to **multiple categories** (Many-to-Many).
* Categories are used for organization and filtering.

#### Category Schema (MVP):
```typescript
interface Category {
  id: UUID;           // Primary Key
  name: string;       // REQUIRED, Unique
  description?: string; // Optional context
  createdAt: Date;    // Default: NOW()
}
```

#### Document ↔ Category Relation:
- `document_categories` join table links `document_id` and `category_id`.
- One document → many categories.
- One category → many documents.

---

### 5. Document Model (MVP Schema)

The core entity of the system, representing a file and its associated metadata, security rules, and workflow state.

```sql
  rejection_reason TEXT NULL,

  is_favorite BOOLEAN DEFAULT FALSE,
  is_shared BOOLEAN DEFAULT FALSE,
  is_deleted BOOLEAN DEFAULT FALSE
)
```

#### Discovery Experience (UI)

The system provides dual layouts for document exploration, toggled via the toolbar:

- **Table View**: High-density list optimized for administrative management and bulk actions.
- **Grid View**: Visual gallery with chronological grouping ("Previous 7 days", "Older") and aesthetic file previews.

Documents can be filtered by:
- **All docs**: Active documents.
- **My docs**: Documents created by the user.
- **Favorites**: Starred documents.
- **Sharing**: Documents currently shared with others.
- **Deleted**: Soft-deleted documents in the bin.

#### Document Lifecycle
```text
UPLOAD → PENDING → APPROVED → ACCESS CONTROL
```
- **PENDING**: waiting for approval.
- **APPROVED**: visible in main system.
- **REJECTED**: denied access, uploader notified of reason.

#### Access Logic
Access is determined by the intersection of status and classification:
```text
IF status != APPROVED → DENY (except for Owner/Admin)

IF classification = INTERNAL → ALLOW

IF classification = RESTRICTED:
    IF access_grant exists → ALLOW
    ELSE → REQUEST ACCESS

IF classification = CONFIDENTIAL:
    IF owner OR access_grant → ALLOW
    ELSE → DENY
```

---

### 6. Classification (Security Levels)

---

### 5. Access Control System (3-Layer Model)

The system uses **3 layers of permissions**, similar to Google Drive:

#### Layer 1: System Permissions (Global Capabilities)
What a user CAN DO across the entire system.

| Permission | Description |
|-----------|-------------|
| `UPLOAD_DOCS` | Can upload new documents |
| `REVIEW_DOCS` | Can approve/reject pending documents |
| `REVIEW_ACCESS` | Can approve/reject access requests |
| `MANAGE_USERS` | Can manage users and global permissions |

#### Layer 2: Classification Gate (Document Visibility)
Determines WHO can even **discover** a document exists:

| Classification | Visibility |
|---------------|-----------|
| `INTERNAL` | All authenticated users can see it |
| `RESTRICTED` | Only users with an `AccessGrant` or Owner/Admin can see it |
| `CONFIDENTIAL` | Only Owner or users with explicit `AccessGrant` |

#### Layer 3: Document-Level Permissions (Granular Actions)
**Google Drive-style granular permissions** — specific actions on a specific document.

| Permission | Description |
|-----------|-------------|
| `VIEW` | Can see document metadata and content preview |
| `DOWNLOAD` | Can download the original file |
| `EDIT` | Can update document metadata / categories |
| `DELETE` | Can soft-delete the document |
| `SHARE` | Can grant access to others (within their own permission level) |
| `MANAGE` | Full control: Change permissions, classification, delete |

#### How Permissions Are Granted

1. **Ownership**: Uploader automatically gets `MANAGE` (all permissions).
2. **Global Admin**: Implicitly has `MANAGE` on all documents.
3. **Access Requests**: When granted, the approver specifies exactly which permissions are given.
4. **Inheritance**: `INTERNAL` docs implicitly grant `VIEW` to all users.

---

### 6. Access Request Workflow

1. User attempts to access/discover a restricted document.
2. System shows "Request Access" button.
3. User selects requested permissions (e.g., "VIEW", "DOWNLOAD") + reason.
4. Approver reviews and specifies final `granted_permissions`.

---

### 7. Core Roles (MVP)

* `ADMIN`: System-wide control.
* `APPROVER`: Can verify documents and grant access.
* `UPLOADER`: Can contribute but requires approval for `Document` status.
* `USER`: Standard consumer.

---

### 8. Document Visibility Rules

* Only `APPROVED` documents appear in searches.
* `PENDING` is restricted to Uploader, Approvers, and Admins.
* `REJECTED` is visible only to Uploader and Admin.

---

### 9. Secure File Access

All file access MUST be routed through the backend:
`GET /documents/:id/download`
1. Check `DOWNLOAD` permission for the user-document pair.
2. Verify document status is `APPROVED`.
3. Stream file from storage (Local/Cloud).

---

---

## 🧱 Tech Stack (MVP)

* Backend: NestJS (Node.js)
* Database: PostgreSQL
* ORM: Prisma
* Frontend: Next.js 16 (React 19, Tailwind CSS 4)
* Storage: Local file system (MVP), Plugin-based (future)

---

## 🔧 Backend Module Status

### ✅ Auth Module (`src/auth/`)
**Implemented:**
* `POST /auth/register` — email + password registration
* `POST /auth/login` — JWT token login
* `POST /auth/logout` — logout (JWT invalidation placeholder)
* `GET /auth/me` — get current user from token
* JWT strategy, guards, decorators

**❌ Missing:**
* `POST /auth/forgot-password` — send reset email with token
* `POST /auth/reset-password` — reset password via token
* `POST /auth/change-password` — authenticated password change (old + new)
* Email verification flow (optional for MVP)
* Password reset token model in Prisma schema
* Rate limiting on auth endpoints

---

### ✅ Users Module (`src/users/`)
**Implemented:**
* `findByEmail()`, `findById()`, `create()` — service layer only
* Prisma repository with basic queries

**❌ Missing:**
* **No UsersController** — no REST endpoints exist
* `GET /users` — list all users (admin only)
* `GET /users/:id` — get user by ID
* `PATCH /users/:id` — update profile (name, avatar, etc.)
* `DELETE /users/:id` — soft delete / deactivate user
* `PATCH /users/:id/role` — change user role (admin only)
* User model fields missing from Prisma schema:
  * `name` (String, optional)
  * `avatar` (String, optional — URL or storage key)
  * `role` (enum: ADMIN, APPROVER, UPLOADER, USER)
  * `status` (enum: ACTIVE, INACTIVE, SUSPENDED)
  * `twoFactorEnabled` (Boolean, default false)

---

### ✅ Permissions Module (`src/permissions/`)
**Implemented:**
* `getUserPermissions()` — fetch user permission set
* `hasAll()` — check if user has all required permissions
* Prisma repository

**❌ Missing:**
* **No PermissionsController** — no REST endpoints exist
* `POST /permissions/assign` — assign permission to user (admin)
* `POST /permissions/revoke` — revoke permission from user (admin)
* `GET /permissions/users/:id` — get all permissions for a user
* Permission guard decorator (`@RequirePermissions(Permission.DOCUMENT_UPLOAD)`)
* Bulk assign/revoke for role-based defaults

---

### ✅ Documents Module (`src/documents/`)
**Implemented:**
* Basic CRUD controller and service
* Upload, list, get by ID
* Prisma repository with relations

**Status:** Most complete module. Needs review/approval workflow endpoints.

---

### ❌ Plugin / Storage Provider Module (NOT IMPLEMENTED)
**Schema has:** `StorageProvider` enum (LOCAL, S3, GCS, AZURE_BLOB) on Document model.

**Needs:**
* `StorageProviderInterface` — abstract contract for all providers
  * `upload(file): Promise<StorageResult>`
  * `download(key): Promise<ReadableStream>`
  * `delete(key): Promise<void>`
  * `getSignedUrl(key, expiry): Promise<string>`
* `LocalStorageProvider` — current local filesystem (refactor existing)
* `S3StorageProvider` — AWS S3 / MinIO compatible
* `GCSStorageProvider` — Google Cloud Storage
* `AzureBlobStorageProvider` — Azure Blob Storage
* `StorageModule` with dynamic provider registration
* Config-based provider selection (via `.env`)
* This enables hotels to use their own storage servers

---

### ❌ Audit Log Module (NOT IMPLEMENTED)
**Needs:**
* Track all sensitive actions (login, document access, permission changes)
* `AuditLog` model in Prisma schema
* Used for compliance and security reporting

---

## 🧠 Key Architectural Principles

* Modular monolith (not microservices yet)
* Separation of concerns:
  * Document management
  * Permissions
  * Approval workflows
* Security-first design
* No public/anonymous access
* Repository pattern (interface + Prisma implementation)
* Plugin-based storage for future extensibility

---

## 🚫 What is NOT included in MVP

* OCR processing
* Dynamic RBAC (roles are fixed for now)
* Real-time notifications (WebSocket)
* Document version control
* External OAuth providers (Google, Microsoft SSO)
* Multi-tenancy (single hotel deployment for now)

---

## 🎯 Expected Outcome

A working internal system where:
* Documents are uploaded and verified
* Users can browse documents
* Access is controlled via permissions
* Approval workflows are enforced
* Users can manage their profiles
* Admins can manage users and permissions
* Password recovery is supported

---

## 💡 Notes for Development

* Keep implementation simple and clear
* Avoid overengineering
* Focus on core workflows first:
  * Upload → Approve → Access → Request
* Follow existing patterns:
  * Repository interface → Prisma implementation
  * Service → Controller → DTOs with validation
  * Guards + decorators for auth/permissions
