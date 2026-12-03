# AuraCare — Entity Relationship Diagram

Single PostgreSQL schema, shared by all three products. Enum tables are omitted for clarity;
enums are listed at the end.

```mermaid
erDiagram
    USER ||--o| USER_PROFILE : has
    USER ||--o{ CONSENT_RECORD : grants
    USER ||--o{ REFRESH_TOKEN : holds
    USER ||--o{ PASSWORD_RESET_TOKEN : requests
    USER ||--o| MEMBERSHIP : subscribes
    USER ||--o| NOTIFICATION_PREFERENCE : configures
    USER ||--o{ NOTIFICATION : receives

    USER ||--o{ COMMUNITY_MEMBERSHIP : joins
    USER ||--o{ POST : authors
    USER ||--o{ COMMENT : writes
    USER ||--o{ REACTION : gives
    USER ||--o{ USER_BLOCK : blocks
    USER ||--o{ JOURNAL_ENTRY : owns
    USER ||--o{ WELLBEING_CHECKIN : records
    USER ||--o{ AURA_POINTS_TRANSACTION : earns
    USER ||--o{ USER_BADGE : awarded
    USER ||--o{ REPORT : files
    USER ||--o{ MODERATION_CASE : moderates
    USER ||--o| SPECIALIST : "may be"
    USER ||--o{ APPOINTMENT : books
    USER ||--o{ WORKSHOP_REGISTRATION : attends
    USER ||--o{ AUDIT_LOG : "acts in"
    USER ||--o{ SURVEY_IMPORT : performs
    USER ||--o{ WEBSITE_PAGE : authors

    COMMUNITY ||--o{ COMMUNITY_MEMBERSHIP : contains
    COMMUNITY ||--o{ COMMUNITY_MODERATOR : has
    COMMUNITY ||--o{ POST : hosts

    POST ||--o{ COMMENT : "receives"
    POST ||--o{ REACTION : "appreciated by"
    COMMENT ||--o{ REACTION : "appreciated by"
    POST ||--o{ REPORT : "reported as"

    REPORT ||--o{ MODERATION_CASE : "resolved by"

    JOURNAL_ENTRY }o--o| REFLECTION_PROMPT : "answers"
    WELLBEING_CHECKIN }o--o| REFLECTION_PROMPT : "answers"

    BADGE ||--o{ USER_BADGE : "awarded as"

    MEMBERSHIP ||--o{ PAYMENT : "billed via"

    SPECIALIST ||--o{ SPECIALIST_CREDENTIAL : holds
    SPECIALIST ||--o{ SPECIALIST_AVAILABILITY : publishes
    SPECIALIST ||--o{ APPOINTMENT : "receives"

    SPECIALIST_AVAILABILITY ||--o| APPOINTMENT : "booked as"
    APPOINTMENT ||--o{ APPOINTMENT_REMINDER : "reminded by"

    WORKSHOP ||--o{ WORKSHOP_REGISTRATION : "filled by"

    SURVEY_IMPORT ||--o{ SURVEY_RESPONSE : aggregates

    USER {
        uuid id PK
        string email UK
        string passwordHash
        enum role "user|moderator|specialist|super_admin"
        enum accountStatus "active|restricted|suspended|deactivated"
        datetime emailVerifiedAt
        string emailVerifyToken UK
        int failedLoginCount
        datetime lockedUntil
        datetime lastLoginAt
        datetime lastActiveAt
        datetime deletedAt
        datetime deletionRequestedAt
        datetime createdAt
    }

    USER_PROFILE {
        uuid id PK
        uuid userId FK UK
        string displayName
        datetime dateOfBirth
        enum ageBand "under_13|teen_13_15|teen_16_17|adult"
        bool isMinor
        string guardianEmail
        datetime guardianConsentGivenAt
        string bio
        string avatarUrl
        string[] interests
    }

    CONSENT_RECORD {
        uuid id PK
        uuid userId FK
        enum kind "terms|privacy|guardian|safeguarding"
        bool granted
        string documentVersion
        string ipHash
        datetime createdAt
    }

    REFRESH_TOKEN {
        uuid id PK
        uuid userId FK
        string tokenHash UK
        uuid familyId
        datetime expiresAt
        datetime revokedAt
        string replacedByHash
        string ipHash
    }

    PASSWORD_RESET_TOKEN {
        uuid id PK
        uuid userId FK
        string tokenHash UK
        datetime expiresAt
        datetime usedAt
    }

    USER_BLOCK {
        uuid id PK
        uuid blockerId FK
        uuid blockedId FK
        datetime createdAt
    }

    COMMUNITY {
        uuid id PK
        string slug UK
        string name
        string description
        string category
        enum[] ageBands
        string[] guidelines
        bool isArchived
    }

    COMMUNITY_MEMBERSHIP {
        uuid id PK
        uuid communityId FK
        uuid userId FK
        datetime joinedAt
    }

    COMMUNITY_MODERATOR {
        uuid id PK
        uuid communityId FK
        uuid userId FK
        datetime assignedAt
    }

    POST {
        uuid id PK
        uuid communityId FK
        uuid authorId FK
        string title
        string body
        enum supportPreference "listen|suggestions|resources"
        bool isRemoved
        datetime removedAt
        uuid removedById
        string removalReason
        datetime createdAt
    }

    COMMENT {
        uuid id PK
        uuid postId FK
        uuid authorId FK
        string body
        bool isRemoved
        datetime createdAt
    }

    REACTION {
        uuid id PK
        uuid userId FK
        uuid postId FK
        uuid commentId FK
        string kind
    }

    REPORT {
        uuid id PK
        uuid reporterId FK
        enum targetType "post|comment|user"
        uuid postId FK
        uuid commentId FK
        uuid reportedUserId
        enum category "harassment|hate_speech|self_harm_concern|spam|misinformation|privacy_violation|other"
        string reason
        enum status "pending|under_review|resolved|escalated|dismissed"
        datetime resolvedAt
        datetime createdAt
    }

    MODERATION_CASE {
        uuid id PK
        uuid reportId FK
        uuid moderatorId FK
        enum action "none|content_removed|account_restricted|account_suspended|escalated_safeguarding"
        enum status
        string notes
        bool escalation
        string prevAuditHash
        string auditHash UK
        datetime createdAt
    }

    JOURNAL_ENTRY {
        uuid id PK
        uuid userId FK
        string title
        string encryptedBody "AES-256-GCM v1:iv:tag:ct"
        int encryptionKeyVersion
        int mood
        uuid promptId FK
        datetime deletedAt
        datetime createdAt
    }

    REFLECTION_PROMPT {
        uuid id PK
        enum kind "daily|weekly"
        string question
        int order
        bool isActive
    }

    WELLBEING_CHECKIN {
        uuid id PK
        uuid userId FK
        enum kind "daily|weekly"
        string checkDate "YYYY-MM-DD"
        int moodScore "1-5"
        int energyScore
        int sleepQuality
        string reflection
        json answers
        uuid promptId FK
        datetime createdAt
    }

    AURA_POINTS_TRANSACTION {
        uuid id PK
        uuid userId FK
        int amount
        enum reason "kindness_badge|constructive_contribution|community_appreciation|participation_milestone"
        string note
        uuid awardedById FK
        datetime createdAt
    }

    BADGE {
        uuid id PK
        string slug UK
        string name
        string description
        string icon
        enum reason
        int threshold
        bool isActive
    }

    USER_BADGE {
        uuid id PK
        uuid userId FK
        uuid badgeId FK
        datetime awardedAt
    }

    MEMBERSHIP {
        uuid id PK
        uuid userId FK UK
        enum tier "free|plus"
        enum status "trialing|active|past_due|canceled|expired"
        datetime currentPeriodEnd
        bool cancelAtPeriodEnd
        datetime startedAt
    }

    PAYMENT {
        uuid id PK
        uuid membershipId FK
        int amountInr
        string currency
        enum status "not_required|pending|paid|refunded"
        string provider
        string providerRef
        datetime refundedAt
    }

    SPECIALIST {
        uuid id PK
        uuid userId FK UK
        string displayName
        string headline
        string bio
        string[] expertise
        string[] languages
        int yearsExperience
        int sessionFeeInr
        enum status "demo|pending_review|verified|rejected|suspended"
        bool isDemo
        datetime verifiedAt
    }

    SPECIALIST_CREDENTIAL {
        uuid id PK
        uuid specialistId FK
        string title
        string institution
        int year
        string documentUrl
        string verificationStatus
        datetime verifiedAt
    }

    SPECIALIST_AVAILABILITY {
        uuid id PK
        uuid specialistId FK
        datetime startsAt
        datetime endsAt
        enum mode "video|audio|in_person"
        bool isBooked
    }

    APPOINTMENT {
        uuid id PK
        uuid specialistId FK
        uuid userId FK
        uuid availabilityId FK UK
        enum status "requested|confirmed|completed|cancelled_by_user|cancelled_by_specialist|no_show"
        enum mode
        int feeInr
        enum paymentStatus
        string notes
        datetime cancelledAt
    }

    APPOINTMENT_REMINDER {
        uuid id PK
        uuid appointmentId FK
        uuid userId FK
        datetime remindAt
        datetime sentAt
    }

    WORKSHOP {
        uuid id PK
        string title
        string description
        string hostName
        datetime startsAt
        datetime endsAt
        int capacity
        bool plusOnly
    }

    WORKSHOP_REGISTRATION {
        uuid id PK
        uuid workshopId FK
        uuid userId FK
        datetime createdAt
    }

    NOTIFICATION {
        uuid id PK
        uuid userId FK
        enum type
        string title
        string body
        bool isRead
        datetime readAt
        json metadata
    }

    NOTIFICATION_PREFERENCE {
        uuid id PK
        uuid userId FK UK
        bool communityAnnouncements
        bool workshopAnnouncements
        bool appointmentReminders
        bool membershipUpdates
        bool platformUpdates
    }

    SURVEY_IMPORT {
        uuid id PK
        string fileName
        uuid importedById FK
        int rowCount
        json columnMapping
        datetime importedAt
        datetime purgedAt
    }

    SURVEY_RESPONSE {
        uuid id PK
        uuid importId FK
        string ageGroup
        string challenges
        string peerSupportInterest
        string preferredFeatures
        string specialistInterest
        string plusInterest
        string suggestion
    }

    WEBSITE_PAGE {
        uuid id PK
        string slug UK
        string title
        string body
        enum status "draft|published|archived"
        uuid authorId FK
        datetime publishedAt
    }

    FAQ {
        uuid id PK
        string question
        string answer
        int order
        enum status
    }

    EDUCATIONAL_RESOURCE {
        uuid id PK
        string title
        string description
        string category
        string body
        bool plusOnly
        enum status
    }

    CONTACT_MESSAGE {
        uuid id PK
        string name
        string email
        enum topic "general|education_partnership|specialist_onboarding|business"
        string message
        enum status "new|in_progress|closed"
    }

    PLATFORM_SETTING {
        string key PK
        json value
    }

    AUDIT_LOG {
        uuid id PK
        uuid actorId FK
        string action
        string entityType
        string entityId
        json metadata
        string ipHash
        string prevHash
        string hash
        datetime createdAt
    }
```

## Key integrity constraints

| Constraint | Purpose |
|---|---|
| `User.email` UNIQUE | One identity across all products |
| `RefreshToken.tokenHash` UNIQUE | Hash-only storage; reuse detection |
| `UserProfile.userId` UNIQUE | Exactly one profile per account |
| `Membership.userId` UNIQUE | Exactly one plan per account |
| `WellbeingCheckIn (userId, kind, checkDate)` UNIQUE | One check-in per day per kind |
| `Reaction (userId, postId, kind)` UNIQUE | Appreciation cannot be double-counted |
| `SpecialistAvailability.appointment` UNIQUE | A slot can never be double-booked |
| `CommunityMembership (communityId, userId)` UNIQUE | No duplicate joins |
| `UserBlock (blockerId, blockedId)` UNIQUE | No duplicate blocks |
| `WorkshopRegistration (workshopId, userId)` UNIQUE | No duplicate registrations |
| `ModerationCase.auditHash` UNIQUE | Tamper-evident chain anchor |

## Enum vocabulary

`Role` · `AgeBand` · `AccountStatus` · `SupportPreference` · `ReportCategory` · `ReportStatus` ·
`ModerationActionType` · `MembershipTier` · `SubscriptionStatus` · `SpecialistStatus` ·
`AppointmentStatus` · `SessionMode` · `PaymentStatus` · `CheckinKind` · `NotificationType` ·
`PointReason` · `ContentStatus` · `ConsentKind` · `ContactTopic` · `ContactStatus` ·
`ReportTargetType`
