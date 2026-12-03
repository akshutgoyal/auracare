import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:auracare/core/support_mode.dart';
import 'package:auracare/core/theme.dart';
import 'package:auracare/widgets/aura_widgets.dart';

/// Helper to pump a widget inside the AuraCare theme.
Future<void> pumpAura(WidgetTester tester, Widget child) {
  return tester.pumpWidget(
    ProviderScope(
      child: MaterialApp(
        theme: buildAuraTheme(),
        home: Scaffold(body: child),
      ),
    ),
  );
}

void main() {
  group('Support preference contract', () {
    test('every preference maps to a backend enum value', () {
      expect(
        SupportPreference.values.map((e) => e.value).toList(),
        ['listen', 'suggestions', 'resources'],
      );
    });

    test('unknown values fall back safely instead of throwing', () {
      expect(SupportPreference.fromValue('listen'), SupportPreference.listen);
      expect(SupportPreference.fromValue('suggestions'),
          SupportPreference.suggestions);
      expect(SupportPreference.fromValue('resources'),
          SupportPreference.resources);
      // A malformed server value must not crash the feed.
      expect(SupportPreference.fromValue('nonsense'), SupportPreference.listen);
    });

    test('each preference carries guidance for reply authors', () {
      for (final preference in SupportPreference.values) {
        expect(preference.label, isNotEmpty);
        expect(preference.hint, isNotEmpty);
        expect(preference.replyGuidance, isNotEmpty);
        expect(preference.shortLabel, isNotEmpty);
      }
    });
  });

  group('Report categories', () {
    test('cover the required safeguarding categories', () {
      final values = ReportCategory.values.map((e) => e.value).toList();
      expect(values, contains('harassment'));
      expect(values, contains('self_harm_concern'));
      expect(values, contains('hate_speech'));
      expect(values, contains('other'));
    });
  });

  group('Labels', () {
    test('age bands render as human-readable ranges', () {
      expect(ageBandLabel('teen_13_15'), '13–15');
      expect(ageBandLabel('teen_16_17'), '16–17');
      expect(ageBandLabel('adult'), 'Adult');
    });

    test('appointment statuses are friendly', () {
      expect(statusLabel('requested'), 'Requested');
      expect(statusLabel('confirmed'), 'Confirmed');
      expect(statusLabel('cancelled_by_user'), 'Cancelled by you');
    });
  });

  group('Emergency disclaimer', () {
    test('states that AuraCare is not an emergency service', () {
      expect(kEmergencyDisclaimer.toLowerCase(), contains('not emergency'));
      expect(kEmergencyDisclaimer.toLowerCase(), contains('emergency number'));
    });
  });

  group('AuraButton', () {
    testWidgets('shows its label and fires the callback', (tester) async {
      var taps = 0;
      await pumpAura(
        tester,
        AuraButton(label: 'Join circle', onPressed: () => taps++),
      );

      expect(find.text('Join circle'), findsOneWidget);
      await tester.tap(find.text('Join circle'));
      await tester.pump();
      expect(taps, 1);
    });

    testWidgets('does not fire when disabled', (tester) async {
      var taps = 0;
      await pumpAura(
        tester,
        AuraButton(label: 'Publish', onPressed: null),
      );

      await tester.tap(find.text('Publish'));
      await tester.pump();
      expect(taps, 0);
    });

    testWidgets('shows a progress indicator while loading', (tester) async {
      await pumpAura(
        tester,
        AuraButton(label: 'Saving', onPressed: () {}, isLoading: true),
      );

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      expect(find.text('Saving'), findsNothing);
    });
  });

  group('AuraBadge', () {
    testWidgets('renders its label', (tester) async {
      await pumpAura(tester, const AuraBadge('Joined'));
      expect(find.text('Joined'), findsOneWidget);
    });
  });

  group('AuraEmptyState', () {
    testWidgets('explains what will appear rather than just saying none',
        (tester) async {
      await pumpAura(
        tester,
        const AuraEmptyState(
          title: 'Nothing written yet',
          description: 'Your journal is entirely private.',
        ),
      );

      expect(find.text('Nothing written yet'), findsOneWidget);
      expect(find.text('Your journal is entirely private.'), findsOneWidget);
    });
  });

  group('AuraErrorBanner', () {
    testWidgets('surfaces the message for assistive tech', (tester) async {
      await pumpAura(tester, const AuraErrorBanner('Session expired'));
      expect(find.text('Session expired'), findsOneWidget);
    });
  });

  group('AuraField', () {
    testWidgets('renders label, hint and error', (tester) async {
      await pumpAura(
        tester,
        const AuraField(
          label: 'Email',
          hint: 'We never share this.',
          error: 'Enter a valid email address',
          required: true,
          child: AuraInput(placeholder: 'you@example.com'),
        ),
      );

      // The label is a RichText (plain text + required marker span).
      expect(
        find.textContaining('Email', findRichText: true),
        findsOneWidget,
      );
      expect(find.text('Enter a valid email address'), findsOneWidget);
      // The hint is suppressed while an error is showing.
      expect(find.text('We never share this.'), findsNothing);
    });
  });

  group('Theme', () {
    test('uses the AuraCare brand palette', () {
      final theme = buildAuraTheme();
      expect(theme.colorScheme.primary, AuraColors.primary);
      expect(theme.scaffoldBackgroundColor, AuraColors.background);
    });

    test('applies Manrope to body text', () {
      final theme = buildAuraTheme();
      expect(theme.textTheme.bodyMedium?.fontFamily, 'Manrope');
    });

    test('exposes the brand gradient system', () {
      expect(AuraColors.auraGradient.colors, hasLength(2));
      expect(AuraColors.primaryGradient.colors.first, const Color(0xFF8264C8));
      expect(AuraColors.primaryGradient.colors.last, const Color(0xFF4284C5));
    });
  });
}
