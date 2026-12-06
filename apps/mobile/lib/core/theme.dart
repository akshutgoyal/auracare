import 'package:material_ui/material_ui.dart';

/// AuraCare design tokens.
///
/// Mirrors `packages/config/src/design-tokens.ts` so the mobile app, website
/// and admin panel render identically: a purple → sky gradient system with
/// soft glass surfaces floating over blurred blobs.
abstract final class AuraColors {
  // ── Core surfaces ──────────────────────────────────────────
  static const background = Color(0xFFFCFCFF);
  static const foreground = Color(0xFF242240);
  static const card = Color(0xFFFFFFFF);

  // ── Action ─────────────────────────────────────────────────
  static const primary = Color(0xFF755DC0);
  static const primaryForeground = Color(0xFFFCFBFF);
  static const secondary = Color(0xFFD6EFFF);
  static const secondaryForeground = Color(0xFF183356);

  // ── Quiet layers ───────────────────────────────────────────
  static const muted = Color(0xFFF4F2FC);
  static const mutedForeground = Color(0xFF60607A);
  static const accent = Color(0xFFEFE8FF);
  static const accentForeground = Color(0xFF3F316C);

  // ── State ──────────────────────────────────────────────────
  static const destructive = Color(0xFFDE3A46);
  static const border = Color(0xFFE5E2F2);
  static const input = Color(0xFFDFDBED);
  static const ring = Color(0xFFA090E3);

  // ── Brand accents ──────────────────────────────────────────
  static const lavender = Color(0xFFBBACEB);
  static const lavenderSoft = Color(0xFFF0EBFF);
  static const sky = Color(0xFFADD7F4);
  static const skySoft = Color(0xFFE1F3FF);
  static const skyStrong = Color(0xFF3080BC);
  static const ink = Color(0xFF242142);
  static const inkForeground = Color(0xFFF5F4FD);

  static const white = Colors.white;
  static const overlay = Color(0x40242240);

  /// Hero wash: violet → lavender → sky, matching the web `--aura-gradient-aura`.
  static const auraGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFFBBACEB), Color(0xFFADD7F4)],
  );

  /// Action gradient used for primary buttons and gradient headline spans.
  static const primaryGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFF8264C8), Color(0xFF4284C5)],
  );

  /// Soft panel gradient behind quiet sections.
  static const softGradient = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [Color(0xFFF0EBFF), Color(0xFFE1F3FF)],
  );

  /// Deep panel used for the dark call-to-action band.
  static const inkGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFF2E2553), Color(0xFF13335A)],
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
  static const sm = 12.0;
  static const md = 16.0;
  static const lg = 20.0;
  static const xl = 24.0;
  static const card = 28.0;
  static const hero = 40.0;
  static const pill = 999.0;
}

abstract final class AuraShadow {
  /// Cards carry the brand hue rather than neutral grey.
  static const card = [
    BoxShadow(color: Color(0x0F242240), blurRadius: 2, offset: Offset(0, 1)),
    BoxShadow(color: Color(0x66755DC0), blurRadius: 50, offset: Offset(0, 20)),
  ];

  static const soft = [
    BoxShadow(color: Color(0x59755DC0), blurRadius: 40, offset: Offset(0, 12)),
  ];

  static const glow = [
    BoxShadow(color: Color(0x8C755DC0), blurRadius: 50, offset: Offset(0, 18)),
  ];
}

/// Typography scale. Manrope carries interface text; Fraunces carries headings
/// so the product keeps a warm, editorial voice rather than a clinical one.
abstract final class AuraText {
  static const display = TextStyle(
    fontFamily: 'Fraunces',
    fontSize: 34,
    height: 1.08,
    fontWeight: FontWeight.w700,
    letterSpacing: -0.8,
    color: AuraColors.foreground,
  );

  static const h1 = TextStyle(
    fontFamily: 'Fraunces',
    fontSize: 27,
    height: 1.15,
    fontWeight: FontWeight.w700,
    letterSpacing: -0.5,
    color: AuraColors.foreground,
  );

  static const h2 = TextStyle(
    fontFamily: 'Fraunces',
    fontSize: 21,
    height: 1.22,
    fontWeight: FontWeight.w600,
    letterSpacing: -0.2,
    color: AuraColors.foreground,
  );

  static const h3 = TextStyle(
    fontFamily: 'Manrope',
    fontSize: 16,
    height: 1.35,
    fontWeight: FontWeight.w700,
    letterSpacing: -0.1,
    color: AuraColors.foreground,
  );

  static const body = TextStyle(
    fontFamily: 'Manrope',
    fontSize: 15,
    height: 1.55,
    color: AuraColors.foreground,
  );

  static const bodyMuted = TextStyle(
    fontFamily: 'Manrope',
    fontSize: 15,
    height: 1.55,
    color: AuraColors.mutedForeground,
  );

  static const small = TextStyle(
    fontFamily: 'Manrope',
    fontSize: 13,
    height: 1.5,
    color: AuraColors.mutedForeground,
  );

  static const tiny = TextStyle(
    fontFamily: 'Manrope',
    fontSize: 11,
    height: 1.45,
    color: AuraColors.mutedForeground,
  );

  static const label = TextStyle(
    fontFamily: 'Manrope',
    fontSize: 13,
    fontWeight: FontWeight.w700,
    color: AuraColors.foreground,
  );

  static const eyebrow = TextStyle(
    fontFamily: 'Manrope',
    fontSize: 10,
    fontWeight: FontWeight.w800,
    letterSpacing: 1.4,
    color: AuraColors.accentForeground,
  );
}

ThemeData buildAuraTheme() {
  final base = ThemeData.light(useMaterial3: true);

  return base.copyWith(
    scaffoldBackgroundColor: AuraColors.background,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AuraColors.primary,
      primary: AuraColors.primary,
      onPrimary: AuraColors.primaryForeground,
      secondary: AuraColors.secondary,
      onSecondary: AuraColors.secondaryForeground,
      surface: AuraColors.card,
      onSurface: AuraColors.foreground,
      error: AuraColors.destructive,
      outline: AuraColors.border,
    ),
    textTheme: base.textTheme.apply(
      fontFamily: 'Manrope',
      bodyColor: AuraColors.foreground,
      displayColor: AuraColors.foreground,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: AuraColors.background,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      centerTitle: false,
      titleTextStyle: TextStyle(
        fontFamily: 'Fraunces',
        fontSize: 19,
        fontWeight: FontWeight.w600,
        letterSpacing: -0.2,
        color: AuraColors.foreground,
      ),
      iconTheme: IconThemeData(color: AuraColors.foreground),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: AuraColors.card,
      surfaceTintColor: Colors.transparent,
      indicatorColor: AuraColors.lavenderSoft,
      height: 68,
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return TextStyle(
          fontFamily: 'Manrope',
          fontSize: 10.5,
          fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
          color: selected
              ? AuraColors.accentForeground
              : AuraColors.mutedForeground,
        );
      }),
      iconTheme: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return IconThemeData(
          size: 22,
          color: selected ? AuraColors.primary : AuraColors.mutedForeground,
        );
      }),
    ),
    /*
     * Content colour must contrast with `backgroundColor`.
     *
     * This previously used `mutedForeground` for both, so every snackbar
     * rendered as a blank pill: the text was the same colour as the surface it
     * sat on. That silently swallowed every user-facing error — report and
     * block failures, upload failures, sign-out problems — making handled
     * failures indistinguishable from nothing happening.
     */
    snackBarTheme: SnackBarThemeData(
      backgroundColor: AuraColors.foreground,
      contentTextStyle: const TextStyle(
        fontFamily: 'Manrope',
        fontSize: 13,
        color: AuraColors.background,
      ),
      actionTextColor: AuraColors.lavender,
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AuraRadius.md),
      ),
    ),
    dividerTheme: const DividerThemeData(
      color: AuraColors.border,
      thickness: 1,
      space: 1,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: AuraColors.card,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      hintStyle: const TextStyle(
        fontFamily: 'Manrope',
        fontSize: 14,
        color: AuraColors.mutedForeground,
      ),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AuraRadius.md),
        borderSide: const BorderSide(color: AuraColors.input),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AuraRadius.md),
        borderSide: const BorderSide(color: AuraColors.input),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AuraRadius.md),
        borderSide: const BorderSide(color: AuraColors.ring, width: 1.6),
      ),
    ),
  );
}
