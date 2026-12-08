import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:auracare/core/theme.dart';
import 'package:auracare/widgets/aura_widgets.dart';
import 'package:auracare/features/profile/delete_account_screen.dart';

/// Cover for the account-deletion screen.
///
/// Deletion cannot be undone from the member's side, so the only thing worth
/// pinning down here is that the confirm button stays disabled until both gates
/// are satisfied — a mistaken tap on a phone is the realistic failure, not
/// malice.
void main() {
  /// The delete action is an `AuraButton`, which renders an `InkWell` rather than a
  /// Material button, so `onTap` is the property that reports enabled state.
  InkWell deleteButton(WidgetTester tester) => tester.widget<InkWell>(
    find.descendant(
      of: find.byType(AuraButton),
      matching: find.byType(InkWell),
    ),
  );

  Future<void> pump(WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(theme: buildAuraTheme(), home: const DeleteAccountScreen()),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('starts with the destructive action disabled', (tester) async {
    await pump(tester);

    expect(deleteButton(tester).onTap, isNull);
  });

  testWidgets('stays disabled with only a password', (tester) async {
    await pump(tester);

    await tester.enterText(find.byType(TextField).first, 'SomePassword1!');
    await tester.pumpAndSettle();

    expect(deleteButton(tester).onTap, isNull);
  });

  testWidgets('stays disabled with only the confirm word', (tester) async {
    await pump(tester);

    await tester.enterText(find.byType(TextField).last, 'DELETE');
    await tester.pumpAndSettle();

    expect(deleteButton(tester).onTap, isNull);
  });

  testWidgets('enables only when password and DELETE are both present', (
    tester,
  ) async {
    await pump(tester);

    await tester.enterText(find.byType(TextField).first, 'SomePassword1!');
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).last, 'DELETE');
    await tester.pumpAndSettle();

    expect(deleteButton(tester).onTap, isNotNull);
  });

  testWidgets('warns what is erased before the member commits', (tester) async {
    await pump(tester);

    // The screen must state the consequences, not just present a button.
    expect(find.textContaining('30 days'), findsOneWidget);
    expect(find.textContaining('signed out on every device'), findsOneWidget);
  });
}
