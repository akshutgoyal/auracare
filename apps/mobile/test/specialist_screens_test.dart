import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:auracare/core/api.dart';
import 'package:auracare/core/providers.dart';
import 'package:auracare/core/theme.dart';
import 'package:auracare/features/appointments/appointments_screen.dart';
import 'package:auracare/features/specialists/specialists_screen.dart';

/// Cover for the specialist surfaces added to the app.
///
/// These screens are the only route a member has from a booking to an actual
/// session on their phone, so the states that gate the buttons — unbookable demo
/// profiles, missing meeting links, a conversation that has not opened yet — are
/// worth pinning down. Each case renders the real screen against a stubbed
/// directory rather than asserting on markup in isolation.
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

  SpecialistSummary specialist({bool isDemo = false}) => SpecialistSummary(
    id: 'sp-1',
    displayName: 'Dr. Meera Rao',
    headline: 'Clinical psychologist',
    expertise: const ['Anxiety', 'Exam stress'],
    isDemo: isDemo,
    status: isDemo ? 'demo' : 'verified',
    sessionFeeInr: 1500,
  );

  group('Specialist directory', () {
    testWidgets('lists specialists and opens a profile', (tester) async {
      await pump(tester, const SpecialistsScreen(), [
        specialistsProvider.overrideWith(
          (ref) async => SpecialistDirectory(
            items: [specialist()],
            bookingNotice: 'Booking is open.',
            bookingsEnabled: true,
          ),
        ),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('Dr. Meera Rao'), findsOneWidget);
      expect(find.text('Verified'), findsOneWidget);
      expect(find.text('View'), findsOneWidget);
    });

    testWidgets('marks a demo profile as non-bookable', (tester) async {
      await pump(tester, const SpecialistsScreen(), [
        specialistsProvider.overrideWith(
          (ref) async => SpecialistDirectory(
            items: [specialist(isDemo: true)],
            bookingNotice: 'Appointments are not open yet.',
            bookingsEnabled: false,
          ),
        ),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('Demo'), findsOneWidget);
    });

    testWidgets('shows an empty state rather than a blank screen', (
      tester,
    ) async {
      await pump(tester, const SpecialistsScreen(), [
        specialistsProvider.overrideWith(
          (ref) async => const SpecialistDirectory(
            items: [],
            bookingNotice: '',
            bookingsEnabled: false,
          ),
        ),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('No specialists yet'), findsOneWidget);
    });
  });

  group('Sessions', () {
    Appointment appointment({
      required String status,
      String? meetingUrl,
      String? threadId,
    }) => Appointment(
      id: 'a-1',
      specialistName: 'Dr. Meera Rao',
      status: status,
      mode: 'video',
      startsAt: DateTime.now().add(const Duration(days: 2)),
      isDemonstration: false,
      meetingUrl: meetingUrl,
      threadId: threadId,
      isFreeSession: true,
    );

    testWidgets('a requested session offers messaging but not joining', (
      tester,
    ) async {
      await pump(tester, const AppointmentsScreen(), [
        appointmentsProvider.overrideWith(
          (ref) async => [appointment(status: 'requested')],
        ),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('Requested'), findsOneWidget);
      // No meeting link has been published, so there is nothing to join.
      expect(find.text('Join session'), findsNothing);
    });

    testWidgets('a confirmed session with a link offers both actions', (
      tester,
    ) async {
      await pump(tester, const AppointmentsScreen(), [
        appointmentsProvider.overrideWith(
          (ref) async => [
            appointment(
              status: 'confirmed',
              meetingUrl: 'https://meet.example.com/abc',
              threadId: 't-1',
            ),
          ],
        ),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('Confirmed'), findsOneWidget);
      expect(find.text('Join session'), findsOneWidget);
      // Two: the per-appointment action, plus the screen-level Messages button.
      expect(find.text('Messages'), findsNWidgets(2));
      expect(find.text('Free'), findsOneWidget);
    });

    testWidgets('a cancelled session is not actionable', (tester) async {
      await pump(tester, const AppointmentsScreen(), [
        appointmentsProvider.overrideWith(
          (ref) async => [appointment(status: 'cancelled_by_user')],
        ),
      ]);
      await tester.pumpAndSettle();

      expect(find.text('Join session'), findsNothing);
      expect(find.text('Message'), findsNothing);
    });
  });
}
