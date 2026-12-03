import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:auracare/core/theme.dart';
import 'package:auracare/features/auth/auth_screens.dart';

void main() {
  testWidgets('welcome screen renders brand chrome', (tester) async {
    await tester.pumpWidget(
      MaterialApp(theme: buildAuraTheme(), home: const WelcomeScreen()),
    );
    await tester.pumpAndSettle();

    // Brand lockup and the tagline.
    expect(find.text('AuraCare'), findsWidgets);
    expect(find.text('You deserve to be heard.'), findsOneWidget);

    // The gradient heading is a RichText whose spans carry the copy.
    // The heading renders as one RichText with the emphasis in a WidgetSpan.
    expect(
      tester
          .widgetList<RichText>(find.byType(RichText))
          .any((w) => w.text.toPlainText().contains('Somewhere quiet')),
      isTrue,
    );
    expect(find.text('listens.'), findsOneWidget);
  });
}
