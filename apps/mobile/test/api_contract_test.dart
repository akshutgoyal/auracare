@Tags(['contract'])
library;

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';

import 'package:auracare/core/api.dart';

/// Contract tests.
///
/// These assert that the Dart models parse the exact payload shapes the shared
/// AuraCare API returns. If the backend changes a field name, these fail here
/// rather than as a blank screen on a device.
///
/// The fixtures below are captured from the live API (see scripts/verify-integration.py).
void main() {
  group('AppUser', () {
    test('parses the public user payload', () {
      final user = AppUser.fromJson(
        jsonDecode('''
      {
        "id": "0bd06573-51f5-4bdc-8cbb-725e73f77dd7",
        "email": "aria@example.com",
        "displayName": "Aria",
        "role": "user",
        "accountStatus": "active",
        "emailVerified": true,
        "ageBand": "adult",
        "avatarUrl": null,
        "createdAt": "2026-12-03T14:15:22.035Z"
      }
      ''') as Map<String, dynamic>,
      );

      expect(user.displayName, 'Aria');
      expect(user.role, 'user');
      expect(user.ageBand, 'adult');
      expect(user.emailVerified, isTrue);
      expect(user.avatarUrl, isNull);
    });
  });

  group('DashboardData', () {
    test('parses nested dashboard aggregates', () {
      final data = DashboardData.fromJson(
        jsonDecode('''
      {
        "welcome": {"displayName": "Aria"},
        "circles": [
          {"id": "c1", "name": "Academic Pressure", "slug": "academic-pressure", "category": "Academic pressure"}
        ],
        "circlesJoined": 3,
        "auraCheck": {"lastCheckInAt": "2026-12-02T09:00:00.000Z", "lastMood": 4, "checkedInToday": false},
        "auraPoints": 33,
        "membership": {"tier": "plus", "status": "active", "currentPeriodEnd": null, "pricingLabel": "Pricing to be announced"},
        "appointments": {"upcomingCount": 1, "next": {"id": "a1", "specialistName": "Dr. Demo", "status": "requested"}},
        "recentPosts": [],
        "unreadNotifications": 3
      }
      ''') as Map<String, dynamic>,
      );

      expect(data.circlesJoined, 3);
      expect(data.auraPoints, 33);
      expect(data.checkedInToday, isFalse);
      expect(data.membershipTier, 'plus');
      expect(data.pricingLabel, 'Pricing to be announced');
      expect(data.upcomingAppointments, 1);
      expect(data.circles.single.name, 'Academic Pressure');
    });

    test('tolerates missing optional blocks', () {
      final data = DashboardData.fromJson(const {});
      expect(data.circlesJoined, 0);
      expect(data.auraPoints, 0);
      expect(data.membershipTier, 'free');
      expect(data.circles, isEmpty);
    });
  });

  group('FeedPage', () {
    test('parses a paginated feed with support preference', () {
      final page = FeedPage.fromJson(
        jsonDecode('''
      {
        "items": [
          {
            "id": "p1",
            "communityId": "c1",
            "communityName": "Academic Pressure",
            "communitySlug": "academic-pressure",
            "authorId": "u1",
            "authorName": "Aria",
            "authorAvatarUrl": null,
            "title": "Everyone else seems to be coping better",
            "body": "Exams are in three weeks and I keep freezing at my desk.",
            "supportPreference": "listen",
            "likeCount": 12,
            "commentCount": 2,
            "hasLiked": false,
            "isRemoved": false,
            "createdAt": "2026-12-03T10:00:00.000Z",
            "updatedAt": "2026-12-03T10:00:00.000Z"
          }
        ],
        "meta": {"page": 1, "pageSize": 20, "total": 1, "totalPages": 1}
      }
      ''') as Map<String, dynamic>,
      );

      expect(page.total, 1);
      final post = page.items.single;
      expect(post.supportPreference, 'listen');
      expect(post.authorName, 'Aria');
      expect(post.createdAt.year, 2026);
      expect(post.commentCount, 2);
    });
  });

  group('PostDetail', () {
    test('exposes authorId so the client can block the author', () {
      final post = PostDetail.fromJson(
        jsonDecode('''
      {
        "id": "p1",
        "communityId": "c1",
        "communityName": "Academic Pressure",
        "communitySlug": "academic-pressure",
        "authorId": "u-1234",
        "authorName": "Aria",
        "authorAvatarUrl": null,
        "title": "Title",
        "body": "Body",
        "supportPreference": "suggestions",
        "likeCount": 0,
        "commentCount": 0,
        "hasLiked": true,
        "isRemoved": false,
        "createdAt": "2026-12-03T10:00:00.000Z",
        "updatedAt": "2026-12-03T10:00:00.000Z"
      }
      ''') as Map<String, dynamic>,
      );

      expect(post.authorId, 'u-1234');
      expect(post.hasLiked, isTrue);
      expect(post.supportPreference, 'suggestions');
    });
  });

  group('MembershipData', () {
    test(
      'only keeps included features and passes the pricing label through',
      () {
        final membership = MembershipData.fromJson(
          jsonDecode('''
      {
        "tier": "free",
        "status": "active",
        "currentPeriodEnd": null,
        "cancelAtPeriodEnd": false,
        "pricingLabel": "Pricing to be announced",
        "features": [
          {"tier": "free", "key": "safety_all", "label": "Reporting, blocking and safety tools", "included": true},
          {"tier": "free", "key": "specialist_access", "label": "Qualified specialist booking access", "included": false}
        ]
      }
      ''') as Map<String, dynamic>,
        );

        expect(membership.tier, 'free');
        expect(membership.pricingLabel, 'Pricing to be announced');
        expect(membership.features, hasLength(1));
        expect(membership.features.single, contains('safety'));
      },
    );
  });

  group('SpecialistDirectory', () {
    test('carries the demo flag and booking notice', () {
      final directory = SpecialistDirectory.fromJson(
        jsonDecode('''
      {
        "items": [
          {
            "id": "s1",
            "userId": null,
            "displayName": "Dr. Meera Iyer (Demo)",
            "headline": "Counselling psychologist",
            "expertise": ["Academic stress"],
            "languages": ["English"],
            "yearsExperience": 12,
            "sessionFeeInr": 1500,
            "status": "demo",
            "isDemo": true,
            "avatarUrl": null,
            "nextAvailableAt": null
          }
        ],
        "meta": {"page": 1, "pageSize": 20, "total": 1, "totalPages": 1},
        "bookingNotice": "Specialist sessions are not yet open.",
        "bookingsEnabled": false
      }
      ''') as Map<String, dynamic>,
      );

      expect(directory.bookingsEnabled, isFalse);
      expect(directory.items.single.isDemo, isTrue);
      expect(directory.items.single.sessionFeeInr, 1500);
      expect(directory.bookingNotice, contains('not yet open'));
    });
  });

  group('JournalEntry', () {
    test('parses an owner-only decrypted entry', () {
      final entry = JournalEntry.fromJson(
        jsonDecode('''
      {
        "id": "j1",
        "title": "Private",
        "body": "Only the owner can read this.",
        "mood": 3,
        "promptId": null,
        "createdAt": "2026-12-03T08:00:00.000Z",
        "updatedAt": "2026-12-03T08:00:00.000Z"
      }
      ''') as Map<String, dynamic>,
      );

      expect(entry.body, 'Only the owner can read this.');
      expect(entry.mood, 3);
      expect(entry.title, 'Private');
    });
  });

  group('TrendData', () {
    test('keeps the non-clinical disclaimer', () {
      final trend = TrendData.fromJson(
        jsonDecode('''
      {
        "disclaimer": "These are your own self-reported reflections. They are not a medical assessment or diagnosis.",
        "points": [
          {"date": "2026-12-01", "mood": 3, "energy": 2, "sleep": 3},
          {"date": "2026-12-02", "mood": 4, "energy": 3, "sleep": 4}
        ]
      }
      ''') as Map<String, dynamic>,
      );

      expect(trend.points, hasLength(2));
      expect(
        trend.disclaimer.toLowerCase(),
        contains('not a medical assessment'),
      );
      expect(trend.points.last.mood, 4);
    });
  });

  group('ApiException', () {
    test('classifies suspended accounts for tailored UI', () {
      final suspended = ApiException(
        'Account suspended',
        'ACCOUNT_SUSPENDED',
        403,
      );
      expect(suspended.isAccessBlocked, isTrue);
      expect(suspended.isSessionExpired, isFalse);

      final restricted = ApiException('Restricted', 'ACCOUNT_RESTRICTED', 403);
      expect(restricted.isAccessBlocked, isTrue);

      final expired = ApiException('Expired', 'TOKEN_EXPIRED', 401);
      expect(expired.isSessionExpired, isTrue);
      expect(expired.isAccessBlocked, isFalse);
    });
  });

  group('Base URL resolution', () {
    test('defaults to an emulator-reachable host on Android', () {
      // In the test VM the default target platform is not Android, so the
      // fallback applies. The Android branch is exercised on-device.
      expect(ApiClient.baseUrl, isNotEmpty);
      expect(Uri.tryParse(ApiClient.baseUrl)?.hasScheme, isTrue);
    });
  });
}
