import { env } from "./config/env.js";

/**
 * OpenAPI 3.0 description of the AuraCare REST API.
 * Served at /api/docs with Swagger UI, raw JSON at /api/openapi.json.
 */
export function buildOpenApiDocument() {
  const bearer = { bearerAuth: [] as string[] };

  const errorResponse = {
    description: "Error",
    content: {
      "application/json": {
        schema: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            error: {
              type: "object",
              properties: {
                code: { type: "string" },
                message: { type: "string" },
                details: {},
              },
            },
          },
        },
      },
    },
  };

  const paged = (itemSchema: object) => ({
    type: "object",
    properties: {
      success: { type: "boolean" },
      data: {
        type: "object",
        properties: {
          items: { type: "array", items: itemSchema },
          meta: {
            type: "object",
            properties: {
              page: { type: "integer" },
              pageSize: { type: "integer" },
              total: { type: "integer" },
              totalPages: { type: "integer" },
            },
          },
        },
      },
    },
  });

  return {
    openapi: "3.0.3",
    info: {
      title: "AuraCare API",
      version: "1.0.0",
      description:
        "Shared backend for the AuraCare mobile app, website and admin panel. One database, one identity model.\n\n**Safety:** journals are private and encrypted, moderators never see them, and specialist bookings are gated on credential verification.",
    },
    servers: [{ url: env.API_BASE_URL }],
    tags: [
      { name: "Auth" },
      { name: "Users" },
      { name: "Communities" },
      { name: "Posts" },
      { name: "Comments" },
      { name: "Reports" },
      { name: "Moderation" },
      { name: "AuraCheck" },
      { name: "Journals" },
      { name: "AuraPoints" },
      { name: "Memberships" },
      { name: "Specialists" },
      { name: "Appointments" },
      { name: "Workshops" },
      { name: "Notifications" },
      { name: "Surveys" },
      { name: "Admin" },
      { name: "Content" },
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
      schemas: {
        Error: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            error: {
              type: "object",
              properties: { code: { type: "string" }, message: { type: "string" } },
            },
          },
        },
        PublicUser: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            email: { type: "string", format: "email" },
            displayName: { type: "string" },
            role: { type: "string", enum: ["user", "moderator", "specialist", "super_admin"] },
            accountStatus: { type: "string" },
            emailVerified: { type: "boolean" },
            ageBand: { type: "string", enum: ["under_13", "teen_13_15", "teen_16_17", "adult"] },
            avatarUrl: { type: "string", nullable: true },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        AuthSession: {
          type: "object",
          properties: {
            user: { $ref: "#/components/schemas/PublicUser" },
            tokens: {
              type: "object",
              properties: {
                accessToken: { type: "string" },
                refreshToken: { type: "string" },
                expiresIn: { type: "integer" },
              },
            },
          },
        },
        Post: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            communityId: { type: "string", format: "uuid" },
            authorId: { type: "string", format: "uuid" },
            authorName: { type: "string" },
            title: { type: "string" },
            body: { type: "string" },
            supportPreference: { type: "string", enum: ["listen", "suggestions", "resources"] },
            likeCount: { type: "integer" },
            commentCount: { type: "integer" },
            hasLiked: { type: "boolean" },
            createdAt: { type: "string", format: "date-time" },
          },
        },
      },
    },
    paths: {
      "/api/auth/register": {
        post: {
          tags: ["Auth"],
          summary: "Create an account",
          description:
            "Requires terms + privacy consent. Accounts under 18 require a guardian email. Under-13 registration is refused.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["email", "password", "displayName", "dateOfBirth", "acceptedTerms", "acceptedPrivacy"],
                  properties: {
                    email: { type: "string", format: "email" },
                    password: { type: "string", minLength: 10 },
                    displayName: { type: "string" },
                    dateOfBirth: { type: "string", format: "date" },
                    acceptedTerms: { type: "boolean" },
                    acceptedPrivacy: { type: "boolean" },
                    guardianEmail: { type: "string", format: "email" },
                  },
                },
              },
            },
          },
          responses: {
            201: { description: "Session created" },
            400: errorResponse,
            409: errorResponse,
          },
        },
      },
      "/api/auth/login": {
        post: {
          tags: ["Auth"],
          summary: "Sign in",
          responses: { 200: { description: "Session" }, 401: errorResponse, 403: errorResponse },
        },
      },
      "/api/auth/refresh": {
        post: {
          tags: ["Auth"],
          summary: "Rotate session",
          description: "Rotates the refresh token. Reusing a rotated token revokes the whole token family.",
        },
      },
      "/api/auth/logout": { post: { tags: ["Auth"], summary: "Sign out" } },
      "/api/auth/me": {
        get: { tags: ["Auth"], summary: "Current user", security: [bearer], responses: { 200: { description: "User" } } },
      },
      "/api/auth/forgot-password": { post: { tags: ["Auth"], summary: "Request password reset link" } },
      "/api/auth/reset-password": { post: { tags: ["Auth"], summary: "Complete password reset" } },
      "/api/auth/verify-email": { post: { tags: ["Auth"], summary: "Verify email address" } },

      "/api/users/me/profile": {
        get: { tags: ["Users"], summary: "Get my profile", security: [bearer] },
        patch: { tags: ["Users"], summary: "Update my profile", security: [bearer] },
      },
      "/api/users/me/dashboard": {
        get: { tags: ["Users"], summary: "Dashboard aggregate", security: [bearer] },
      },
      "/api/users/me/consents": {
        get: { tags: ["Users"], summary: "Consent history", security: [bearer] },
        post: { tags: ["Users"], summary: "Record consent", security: [bearer] },
      },
      "/api/users/me": { delete: { tags: ["Users"], summary: "Request account deletion", security: [bearer] } },
      "/api/users/me/blocks": { get: { tags: ["Users"], summary: "Blocked members", security: [bearer] } },

      "/api/communities": {
        get: { tags: ["Communities"], summary: "List communities visible to my age band", security: [bearer] },
        post: { tags: ["Communities"], summary: "Create community (moderator+)", security: [bearer] },
      },
      "/api/communities/{slug}": { get: { tags: ["Communities"], summary: "Community detail", security: [bearer] } },
      "/api/communities/{slug}/join": { post: { tags: ["Communities"], summary: "Join community", security: [bearer] } },
      "/api/communities/{slug}/leave": { delete: { tags: ["Communities"], summary: "Leave community", security: [bearer] } },

      "/api/posts": {
        get: {
          tags: ["Posts"],
          summary: "Community feed",
          description: "Age-filtered, block-aware, removed content excluded.",
          security: [bearer],
          parameters: [
            { name: "page", in: "query", schema: { type: "integer" } },
            { name: "pageSize", in: "query", schema: { type: "integer" } },
            { name: "communityId", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "supportPreference", in: "query", schema: { type: "string" } },
          ],
          responses: { 200: { description: "Feed", content: { "application/json": { schema: paged({ $ref: "#/components/schemas/Post" }) } } } },
        },
        post: {
          tags: ["Posts"],
          summary: "Create post (requires support preference)",
          security: [bearer],
          responses: { 201: { description: "Created" }, 403: errorResponse },
        },
      },
      "/api/posts/{id}": {
        get: { tags: ["Posts"], summary: "Post detail", security: [bearer] },
        patch: { tags: ["Posts"], summary: "Edit own post", security: [bearer] },
        delete: { tags: ["Posts"], summary: "Delete own post", security: [bearer] },
      },
      "/api/posts/{id}/appreciate": { post: { tags: ["Posts"], summary: "Toggle appreciation", security: [bearer] } },
      "/api/posts/{id}/comments": {
        get: { tags: ["Comments"], summary: "List comments", security: [bearer] },
        post: { tags: ["Comments"], summary: "Add comment", security: [bearer] },
      },

      "/api/reports": { post: { tags: ["Reports"], summary: "Report content or a member", security: [bearer] } },
      "/api/reports/mine": { get: { tags: ["Reports"], summary: "My reports", security: [bearer] } },

      "/api/moderation/reports": {
        get: { tags: ["Moderation"], summary: "Moderation queue (moderator+)", security: [bearer] },
      },
      "/api/moderation/reports/{id}": {
        get: { tags: ["Moderation"], summary: "Report detail", security: [bearer] },
      },
      "/api/moderation/decisions": {
        post: {
          tags: ["Moderation"],
          summary: "Record decision (hash-chained)",
          security: [bearer],
          responses: { 201: { description: "Decision recorded" } },
        },
      },
      "/api/moderation/cases": { get: { tags: ["Moderation"], summary: "Decision history", security: [bearer] } },
      "/api/moderation/chain/verify": {
        get: { tags: ["Moderation"], summary: "Verify decision chain integrity", security: [bearer] },
      },

      "/api/checkins": {
        post: { tags: ["AuraCheck"], summary: "Submit check-in (one per day)", security: [bearer] },
        get: { tags: ["AuraCheck"], summary: "Check-in history", security: [bearer] },
      },
      "/api/checkins/today": { get: { tags: ["AuraCheck"], summary: "Today's check-in status", security: [bearer] } },
      "/api/checkins/trend": { get: { tags: ["AuraCheck"], summary: "Self-reported trend", security: [bearer] } },

      "/api/journals": {
        get: {
          tags: ["Journals"],
          summary: "My journal entries (owner only, decrypted per request)",
          security: [bearer],
        },
        post: { tags: ["Journals"], summary: "Create entry (AES-256-GCM encrypted at rest)", security: [bearer] },
      },
      "/api/journals/{id}": {
        get: { tags: ["Journals"], summary: "Read own entry", security: [bearer] },
        patch: { tags: ["Journals"], summary: "Update own entry", security: [bearer] },
        delete: { tags: ["Journals"], summary: "Delete own entry", security: [bearer] },
      },

      "/api/points/me": { get: { tags: ["AuraPoints"], summary: "My points and badges", security: [bearer] } },
      "/api/points/badges": { get: { tags: ["AuraPoints"], summary: "Badge catalogue", security: [bearer] } },

      "/api/memberships/plans": {
        get: { tags: ["Memberships"], summary: "Plan comparison (pricing unannounced)" },
      },
      "/api/memberships/me": { get: { tags: ["Memberships"], summary: "My membership", security: [bearer] } },
      "/api/memberships/me/cancel": { post: { tags: ["Memberships"], summary: "Cancel renewal", security: [bearer] } },
      "/api/memberships/admin/all": {
        get: { tags: ["Memberships"], summary: "All memberships (super admin)", security: [bearer] },
      },

      "/api/specialists": {
        get: { tags: ["Specialists"], summary: "Directory (demo profiles labelled)" },
      },
      "/api/specialists/{id}": { get: { tags: ["Specialists"], summary: "Specialist profile" } },
      "/api/specialists/me/profile": {
        get: { tags: ["Specialists"], summary: "My specialist profile", security: [bearer] },
        patch: { tags: ["Specialists"], summary: "Update my specialist profile", security: [bearer] },
      },
      "/api/specialists/me/availability": {
        post: { tags: ["Specialists"], summary: "Add availability slot", security: [bearer] },
      },
      "/api/specialists/admin/applications": {
        get: { tags: ["Specialists"], summary: "Applications (super admin)", security: [bearer] },
      },
      "/api/specialists/admin/{id}/verify": {
        post: {
          tags: ["Specialists"],
          summary: "Verify or reject specialist (super admin)",
          description: "Demonstration profiles are explicitly refused.",
          security: [bearer],
        },
      },

      "/api/appointments": {
        post: {
          tags: ["Appointments"],
          summary: "Request a booking",
          description:
            "Requires AuraPlus. Refused for demonstration specialists. Slot is claimed atomically to prevent double booking.",
          security: [bearer],
        },
      },
      "/api/appointments/me": { get: { tags: ["Appointments"], summary: "My appointments", security: [bearer] } },
      "/api/appointments/specialist/me": {
        get: { tags: ["Appointments"], summary: "My schedule (specialist only)", security: [bearer] },
      },
      "/api/appointments/{id}/cancel": { post: { tags: ["Appointments"], summary: "Cancel", security: [bearer] } },
      "/api/appointments/{id}/confirm": { post: { tags: ["Appointments"], summary: "Confirm (specialist)", security: [bearer] } },
      "/api/appointments/{id}/complete": { post: { tags: ["Appointments"], summary: "Complete (specialist)", security: [bearer] } },

      "/api/workshops": { get: { tags: ["Workshops"], summary: "Upcoming workshops", security: [bearer] } },
      "/api/workshops/{id}/register": {
        post: { tags: ["Workshops"], summary: "Register (Plus for plusOnly)", security: [bearer] },
      },

      "/api/notifications": { get: { tags: ["Notifications"], summary: "My notifications", security: [bearer] } },
      "/api/notifications/read-all": {
        post: { tags: ["Notifications"], summary: "Mark all read", security: [bearer] },
      },
      "/api/notifications/broadcast": {
        post: {
          tags: ["Notifications"],
          summary: "Broadcast (super admin, respects preferences)",
          security: [bearer],
        },
      },

      "/api/surveys/import": {
        post: {
          tags: ["Surveys"],
          summary: "Import Google Form CSV (super admin)",
          description:
            "multipart/form-data with a `file` field. Identifying columns are dropped before storage; only aggregates persist.",
          security: [bearer],
        },
      },
      "/api/surveys": { get: { tags: ["Surveys"], summary: "Import history", security: [bearer] } },
      "/api/surveys/{id}/aggregate": {
        get: { tags: ["Surveys"], summary: "Aggregate charts", security: [bearer] },
      },

      "/api/admin/stats": {
        get: {
          tags: ["Admin"],
          summary: "Platform statistics (moderator+)",
          description: "Computed live from the database. Revenue is null until payments exist.",
          security: [bearer],
        },
      },
      "/api/admin/analytics": {
        get: { tags: ["Admin"], summary: "Charts data (moderator+)", security: [bearer] },
      },
      "/api/admin/users": {
        get: { tags: ["Admin"], summary: "User listing with search/filters", security: [bearer] },
      },
      "/api/admin/users/{id}/status": {
        patch: { tags: ["Admin"], summary: "Change account status", security: [bearer] },
      },
      "/api/admin/users/{id}/role": {
        post: { tags: ["Admin"], summary: "Assign role (super admin)", security: [bearer] },
      },
      "/api/admin/audit-logs": { get: { tags: ["Admin"], summary: "Audit log", security: [bearer] } },
      "/api/admin/audit-verify": {
        get: { tags: ["Admin"], summary: "Verify audit hash chain", security: [bearer] },
      },
      "/api/admin/deletion-requests": {
        get: { tags: ["Admin"], summary: "Deletion requests", security: [bearer] },
      },

      "/api/content/pages/{slug}": { get: { tags: ["Content"], summary: "Published page" } },
      "/api/content/faqs": { get: { tags: ["Content"], summary: "Published FAQs" } },
      "/api/content/resources": {
        get: { tags: ["Content"], summary: "Resources (Plus bodies gated server-side)" },
      },
      "/api/content/contact": { post: { tags: ["Content"], summary: "Contact form submission" } },
      "/api/content/admin/pages": {
        get: { tags: ["Content"], summary: "All pages incl. drafts", security: [bearer] },
      },
      "/api/content/admin/pages/{slug}": {
        put: { tags: ["Content"], summary: "Save page (draft/publish)", security: [bearer] },
      },
      "/api/content/admin/contact-messages": {
        get: { tags: ["Content"], summary: "Contact inbox", security: [bearer] },
      },
    },
  };
}
