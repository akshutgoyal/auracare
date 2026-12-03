import 'package:material_ui/material_ui.dart';

/// AuraCare design tokens.
///
/// Mirrors the palette and rhythm used by the website and admin panel so the
/// brand reads identically across all three products.
abstract final class AuraColors {
  static const lavender = Color(0xFF8B7BD8);
  static const lavenderDeep = Color(0xFF6B5BBF);
  static const lavenderSoft = Color(0xFFEDE9FB);
  static const lavenderFaint = Color(0xFFF7F5FE);
  static const lavenderBorder = Color(0xFFE1DAF9);
  static const lavenderMist = Color(0xFFCBBEF4);

  static const lilac = Color(0xFFF6F3FD);
  static const plum = Color(0xFF2E2640);
  static const ink = Color(0xFF3A3350);
  static const muted = Color(0xFF6E6786);

  static const white = Colors.white;
  static const success = Color(0xFF4C9A7A);
  static const warning = Color(0xFFD89B4A);
  static const danger = Color(0xFFC25B6B);

  static const overlay = Color(0x592E2640);

  /// Soft lavender wash used behind hero surfaces.
  static const heroGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFF7A66CD), Color(0xFF6B5BBF)],
  );
}

abstract final class AuraSpace {
  static const xs = 4.0;
  static const sm = 8.0;
  static const md = 12.0;
  static const lg = 16.0;
  static const xl = 24.0;
  static const xxl = 32.0;
  static const xxxl = 48.0;
}

abstract final class AuraRadius {
  static const sm = 10.0;
  static const md = 14.0;
  static const lg = 20.0;
  static const xl = 26.0;
  static const hero = 28.0;
  static const pill = 999.0;
}

abstract final class AuraShadow {
  static const card = [
    BoxShadow(
      color: Color(0x14463878),
      blurRadius: 20,
      offset: Offset(0, 8),
    ),
  ];

  static const lifted = [
    BoxShadow(
      color: Color(0x24463878),
      blurRadius: 32,
      offset: Offset(0, 14),
    ),
  ];
}

/// Typography scale. Inter carries interface text; Fraunces carries headings so
/// the product keeps a warm, editorial voice rather than a clinical one.
abstract final class AuraText {
  static const display = TextStyle(
    fontFamily: 'Fraunces',
    fontSize: 32,
    height: 1.12,
    fontWeight: FontWeight.w700,
    letterSpacing: -0.6,
    color: AuraColors.plum,
  );

  static const h1 = TextStyle(
    fontFamily: 'Fraunces',
    fontSize: 26,
    height: 1.2,
    fontWeight: FontWeight.w700,
    letterSpacing: -0.4,
    color: AuraColors.plum,
  );

  static const h2 = TextStyle(
    fontFamily: 'Fraunces',
    fontSize: 21,
    height: 1.25,
    fontWeight: FontWeight.w600,
    color: AuraColors.plum,
  );

  static const h3 = TextStyle(
    fontFamily: 'Inter',
    fontSize: 16,
    height: 1.35,
    fontWeight: FontWeight.w600,
    color: AuraColors.plum,
  );

  static const body = TextStyle(
    fontFamily: 'Inter',
    fontSize: 15,
    height: 1.55,
    color: AuraColors.ink,
  );

  static const bodyMuted = TextStyle(
    fontFamily: 'Inter',
    fontSize: 15,
    height: 1.55,
    color: AuraColors.muted,
  );

  static const small = TextStyle(
    fontFamily: 'Inter',
    fontSize: 13,
    height: 1.5,
    color: AuraColors.muted,
  );

  static const tiny = TextStyle(
    fontFamily: 'Inter',
    fontSize: 11,
    height: 1.45,
    color: AuraColors.muted,
  );

  static const label = TextStyle(
    fontFamily: 'Inter',
    fontSize: 13,
    fontWeight: FontWeight.w600,
    color: AuraColors.plum,
  );

  static const eyebrow = TextStyle(
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: FontWeight.w700,
    letterSpacing: 1.1,
    color: AuraColors.lavenderDeep,
  );
}

ThemeData buildAuraTheme() {
  final base = ThemeData.light(useMaterial3: true);

  return base.copyWith(
    scaffoldBackgroundColor: AuraColors.lavenderFaint,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AuraColors.lavender,
      primary: AuraColors.lavenderDeep,
      secondary: AuraColors.lavender,
      surface: AuraColors.white,
      error: AuraColors.danger,
    ),
    textTheme: base.textTheme.apply(
      fontFamily: 'Inter',
      bodyColor: AuraColors.ink,
      displayColor: AuraColors.plum,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: AuraColors.white,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      centerTitle: false,
      titleTextStyle: TextStyle(
        fontFamily: 'Inter',
        fontSize: 17,
        fontWeight: FontWeight.w600,
        color: AuraColors.plum,
      ),
      iconTheme: IconThemeData(color: AuraColors.plum),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: AuraColors.white,
      surfaceTintColor: Colors.transparent,
      indicatorColor: AuraColors.lavenderSoft,
      height: 66,
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return TextStyle(
          fontFamily: 'Inter',
          fontSize: 10.5,
          fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
          color: selected ? AuraColors.lavenderDeep : AuraColors.muted,
        );
      }),
      iconTheme: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return IconThemeData(
          size: 22,
          color: selected ? AuraColors.lavenderDeep : AuraColors.muted,
        );
      }),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: AuraColors.plum,
      contentTextStyle: const TextStyle(
        fontFamily: 'Inter',
        fontSize: 13,
        color: Colors.white,
      ),
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AuraRadius.md),
      ),
    ),
    dividerTheme: const DividerThemeData(
      color: AuraColors.lavenderBorder,
      thickness: 1,
      space: 1,
    ),
  );
}
