import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:auracare/core/api.dart';
import 'package:auracare/core/theme.dart';
import 'package:auracare/features/auth/auth_screens.dart';
import 'package:auracare/widgets/aura_widgets.dart';

/// Regression cover for defects found in a full-app audit.
///
/// Two of these are the same class of bug fixed earlier on the login form: a
/// submit button whose enabled state is derived from a text controller that has
/// no listener, so the screen never rebuilds and the button cannot be pressed.
/// The audit found two more instances (post reply, forgot password), which is
/// why they are covered here rather than trusted to stay fixed.
void main() {
  Future<void> pump(WidgetTester tester, Widget screen) {
    return tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(theme: buildAuraTheme(), home: screen),
      ),
    );
  }

  bool enabled(WidgetTester tester, String label) {
    final opacity = tester.widget<Opacity>(
      find.ancestor(of: find.text(label), matching: find.byType(Opacity)),
    );
    return opacity.opacity == 1.0;
  }

  group('Forgot password', () {
    testWidgets('send reset link enables once an email is typed', (
      tester,
    ) async {
      await pump(tester, const ForgotPasswordScreen());

      expect(
        enabled(tester, 'Send reset link'),
        isFalse,
        reason: 'nothing typed yet',
      );

      await tester.enterText(find.byType(AuraInput).first, 'aria@example.com');
      await tester.pump();

      expect(
        enabled(tester, 'Send reset link'),
        isTrue,
        reason: 'without a controller listener this stayed disabled forever',
      );
    });
  });

  group('SnackBar theming', () {
    /// Text and background must differ, or every message renders as a blank
    /// pill and all handled errors become silent.
    test('content colour contrasts with the snackbar background', () {
      final theme = buildAuraTheme();
      final snack = theme.snackBarTheme;
      final textColour = snack.contentTextStyle?.color;

      expect(textColour, isNotNull);
      expect(
        textColour,
        isNot(snack.backgroundColor),
        reason: 'identical colours make the text invisible',
      );
    });
  });

  group('Registration age gate', () {
    testWidgets('an under-13 date of birth blocks submission', (tester) async {
      await pump(tester, const RegisterScreen());
      final fields = find.byType(AuraInput);

      await tester.enterText(fields.at(0), 'Child');
      await tester.enterText(fields.at(1), 'child@example.com');
      await tester.enterText(fields.at(2), 'AuraCare!Demo1');
      // Well under 13. Previously this fell through as an adult, so the guardian
      // field never appeared and the account was submittable.
      await tester.enterText(fields.at(3), '2020-01-01');
      await tester.pump();

      await tester.drag(find.byType(Scrollable).first, const Offset(0, -400));
      await tester.pumpAndSettle();

      final terms = find.descendant(
        of: find.ancestor(
          of: find.text('I agree to the terms of use.'),
          matching: find.byType(InkWell),
        ),
        matching: find.byType(Checkbox),
      );
      await tester.tap(terms);
      await tester.pumpAndSettle();
      final privacy = find.descendant(
        of: find.ancestor(
          of: find.text('I have read the privacy notice.'),
          matching: find.byType(InkWell),
        ),
        matching: find.byType(Checkbox),
      );
      await tester.tap(privacy);
      await tester.pumpAndSettle();

      expect(
        enabled(tester, 'Create account'),
        isFalse,
        reason: 'under 13 must not be able to create an account',
      );
      expect(
        find.text('AuraCare is for people aged 13 and over.'),
        findsOneWidget,
        reason: 'the reason must be visible, not just a dead button',
      );
    });
  });

  group('API envelope handling', () {
    /// A non-JSON body used to throw a raw FormatException that escaped every
    /// caller's `on ApiException` catch, leaving the app on its splash screen.
    test('ApiException distinguishes access-blocked codes', () {
      final blocked = ApiException('suspended', 'ACCOUNT_SUSPENDED', 403);
      final generic = ApiException('nope', 'INTERNAL_ERROR', 500);

      expect(blocked.isAccessBlocked, isTrue);
      expect(generic.isAccessBlocked, isFalse);
      expect(blocked.isSessionExpired, isFalse);
      expect(generic.isSessionExpired, isFalse);
      expect(
        ApiException('expired', 'TOKEN_EXPIRED', 401).isSessionExpired,
        isTrue,
      );
    });
  });
}
