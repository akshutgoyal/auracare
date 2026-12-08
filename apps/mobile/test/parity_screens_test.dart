import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:auracare/core/api.dart';
import 'package:auracare/core/providers.dart';
import 'package:auracare/core/theme.dart';
import 'package:auracare/widgets/aura_widgets.dart';
import 'package:auracare/features/membership/membership_screen.dart';
import 'package:auracare/features/notifications/notifications_screen.dart';
import 'package:auracare/features/workshops/workshops_screen.dart';

/// Covers the three features that existed on the website only.
///
/// Each screen has states that decide whether an action is offered at all — a
/// full workshop, a Plus-only workshop, a free membership with no upgrade path.
/// Those are the cases worth pinning, because they are the ones a member hits
/// and reads as a bug if they are wrong.
void main() {
  Future<void> pump(
    WidgetTester tester,
    Widget screen,
    List<dynamic> overrides,
  ) {
    return tester.pumpWidget(
      ProviderScope(
        overrides: overrides.cast(),
        child: MaterialApp(theme: buildAuraTheme(), home: screen),
      ),
    );
  }

  Workshop workshop({
    bool isRegistered = false,
    bool plusOnly = false,
    int capacity = 20,
    int attendeeCount = 5,
  }) => Workshop(
    id: 'w-1',
    title: 'Exam season reset',
    description: 'A guided session on managing pressure.',
    hostName: 'Dr. Meera Rao',
    startsAt: DateTime.now().add(const Duration(days: 3)),
    endsAt: DateTime.now().add(const Duration(days: 3, hours: 1)),
    capacity: capacity,
    attendeeCount: attendeeCount,
    plusOnly: plusOnly,
    isRegistered: isRegistered,
  );

  group('Workshops', () {
    testWidgets('offers registration for an open workshop', (tester) async {
      await pump(tester, const WorkshopsScreen(), [
        workshopsProvider.overrideWith((ref) async => [workshop()]),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('Exam season reset'), findsOneWidget);
      expect(find.text('Register'), findsOneWidget);
      expect(find.textContaining('15 of 20 places left'), findsOneWidget);
    });

    testWidgets('shows Registered and offers leaving once joined', (
      tester,
    ) async {
      await pump(tester, const WorkshopsScreen(), [
        workshopsProvider.overrideWith(
          (ref) async => [workshop(isRegistered: true)],
        ),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('Registered'), findsOneWidget);
      expect(find.text('Leave'), findsOneWidget);
    });

    testWidgets('a full workshop cannot be registered for', (tester) async {
      await pump(tester, const WorkshopsScreen(), [
        workshopsProvider.overrideWith(
          (ref) async => [workshop(capacity: 10, attendeeCount: 10)],
        ),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('Full'), findsWidgets);
      final button = tester.widget<AuraButton>(
        find.widgetWithText(AuraButton, 'Full'),
      );
      expect(button.onPressed, isNull);
    });

    testWidgets('a Plus-only workshop disables the button', (tester) async {
      await pump(tester, const WorkshopsScreen(), [
        workshopsProvider.overrideWith(
          (ref) async => [workshop(plusOnly: true)],
        ),
      ]);
      await tester.pumpAndSettle();

      final button = tester.widget<AuraButton>(
        find.widgetWithText(AuraButton, 'AuraPlus only'),
      );
      expect(button.onPressed, isNull);
    });

    testWidgets('shows an empty state with no workshops', (tester) async {
      await pump(tester, const WorkshopsScreen(), [
        workshopsProvider.overrideWith((ref) async => []),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('No workshops scheduled'), findsOneWidget);
    });
  });

  group('Notifications', () {
    AppNotification note({required bool isRead}) => AppNotification(
      id: isRead ? 'n-read' : 'n-unread',
      type: 'appointment_reminder',
      title: isRead ? 'Old notice' : 'Session confirmed',
      body: 'Dr. Meera Rao confirmed your session.',
      isRead: isRead,
      createdAt: DateTime.now(),
    );

    testWidgets('offers mark-all-read only when something is unread', (
      tester,
    ) async {
      await pump(tester, const NotificationsScreen(), [
        notificationsProvider.overrideWith(
          (ref) async => [note(isRead: false)],
        ),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('Mark all read'), findsOneWidget);
      expect(find.text('Session confirmed'), findsOneWidget);
    });

    testWidgets('hides mark-all-read when everything is read', (tester) async {
      await pump(tester, const NotificationsScreen(), [
        notificationsProvider.overrideWith((ref) async => [note(isRead: true)]),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('Mark all read'), findsNothing);
    });

    testWidgets('shows an empty state', (tester) async {
      await pump(tester, const NotificationsScreen(), [
        notificationsProvider.overrideWith((ref) async => []),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('Nothing new'), findsOneWidget);
    });
  });

  group('Membership', () {
    MembershipData membership({
      required String tier,
      bool cancelAtPeriodEnd = false,
    }) => MembershipData(
      tier: tier,
      status: 'active',
      pricingLabel: 'Pricing to be announced',
      features: const ['Private journal', 'Specialist sessions'],
      currentPeriodEnd: DateTime.now()
          .add(const Duration(days: 20))
          .toIso8601String(),
      cancelAtPeriodEnd: cancelAtPeriodEnd,
    );

    testWidgets('a Plus member can stop the renewal', (tester) async {
      await pump(tester, const MembershipScreen(), [
        membershipProvider.overrideWith(
          (ref) async => membership(tier: 'plus'),
        ),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('AuraCare Plus'), findsOneWidget);
      expect(find.text('Cancel renewal'), findsOneWidget);
    });

    testWidgets('a cancelled renewal offers resume', (tester) async {
      await pump(tester, const MembershipScreen(), [
        membershipProvider.overrideWith(
          (ref) async => membership(tier: 'plus', cancelAtPeriodEnd: true),
        ),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('Resume renewal'), findsOneWidget);
      expect(find.textContaining('renewal is cancelled'), findsOneWidget);
    });

    testWidgets('a free member sees no purchase button', (tester) async {
      await pump(tester, const MembershipScreen(), [
        membershipProvider.overrideWith(
          (ref) async => membership(tier: 'free'),
        ),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('AuraCare Free'), findsOneWidget);
      // Payments are not connected, so no checkout may be implied.
      expect(find.text('Cancel renewal'), findsNothing);
      expect(find.text('Upgrade'), findsNothing);
      expect(find.textContaining('not open yet'), findsOneWidget);
    });
  });
}
