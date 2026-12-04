import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';

/// Rounded surface used for every content block.
class AuraCard extends StatelessWidget {
  const AuraCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(AuraSpace.lg),
    this.color,
    this.borderColor,
    this.onTap,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color? color;
  final Color? borderColor;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final content = Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: color ?? AuraColors.card,
        borderRadius: BorderRadius.circular(AuraRadius.lg),
        border: Border.all(color: borderColor ?? AuraColors.border),
        boxShadow: AuraShadow.card,
      ),
      child: child,
    );

    if (onTap == null) return content;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AuraRadius.lg),
        child: content,
      ),
    );
  }
}

/// Primary, secondary and destructive actions in one widget.
class AuraButton extends StatelessWidget {
  const AuraButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = AuraButtonVariant.primary,
    this.isLoading = false,
    this.icon,
    this.expand = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final AuraButtonVariant variant;
  final bool isLoading;
  final IconData? icon;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final disabled = onPressed == null || isLoading;

    final (background, foreground, border) = switch (variant) {
      AuraButtonVariant.primary => (
        AuraColors.primary,
        AuraColors.primaryForeground,
        null,
      ),
      AuraButtonVariant.secondary => (
        AuraColors.card,
        AuraColors.foreground,
        AuraColors.border,
      ),
      AuraButtonVariant.ghost => (
        Colors.transparent,
        AuraColors.foreground,
        null,
      ),
      AuraButtonVariant.danger => (
        AuraColors.destructive,
        AuraColors.card,
        null,
      ),
    };

    final child = isLoading
        ? SizedBox(
            height: 18,
            width: 18,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              valueColor: AlwaysStoppedAnimation(foreground),
            ),
          )
        : Row(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (icon != null) ...[
                Icon(icon, size: 18, color: foreground),
                const SizedBox(width: AuraSpace.sm),
              ],
              Text(
                label,
                style: TextStyle(
                  fontFamily: 'Manrope',
                  fontSize: 14.5,
                  fontWeight: FontWeight.w600,
                  color: foreground,
                ),
              ),
            ],
          );

    return Opacity(
      opacity: disabled && !isLoading ? 0.5 : 1,
      child: Container(
        width: expand ? double.infinity : null,
        height: 50,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AuraRadius.pill),
          gradient: variant == AuraButtonVariant.primary
              ? AuraColors.primaryGradient
              : null,
          boxShadow: variant == AuraButtonVariant.primary && !disabled
              ? AuraShadow.glow
              : null,
        ),
        child: Material(
          color: background == AuraColors.primary
              ? Colors.transparent
              : background,
          borderRadius: BorderRadius.circular(AuraRadius.pill),
          child: InkWell(
            onTap: disabled ? null : onPressed,
            borderRadius: BorderRadius.circular(AuraRadius.pill),
            child: Container(
              alignment: Alignment.center,
              padding: const EdgeInsets.symmetric(horizontal: AuraSpace.xl),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(AuraRadius.pill),
                border: border == null ? null : Border.all(color: border),
              ),
              child: child,
            ),
          ),
        ),
      ),
    );
  }
}

enum AuraButtonVariant { primary, secondary, ghost, danger }

/// Small status pill.
class AuraBadge extends StatelessWidget {
  const AuraBadge(this.label, {super.key, this.tone = AuraBadgeTone.lavender});

  final String label;
  final AuraBadgeTone tone;

  @override
  Widget build(BuildContext context) {
    final (background, foreground) = switch (tone) {
      AuraBadgeTone.lavender => (
        AuraColors.lavenderSoft,
        AuraColors.accentForeground,
      ),
      AuraBadgeTone.success => (
        AuraColors.skyStrong.withValues(alpha: 0.12),
        AuraColors.skyStrong,
      ),
      AuraBadgeTone.warning => (
        AuraColors.secondaryForeground.withValues(alpha: 0.14),
        AuraColors.secondaryForeground,
      ),
      AuraBadgeTone.danger => (
        AuraColors.destructive.withValues(alpha: 0.12),
        AuraColors.destructive,
      ),
      AuraBadgeTone.neutral => (
        AuraColors.lavenderSoft,
        AuraColors.mutedForeground,
      ),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(AuraRadius.pill),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontFamily: 'Manrope',
          fontSize: 11,
          fontWeight: FontWeight.w600,
          color: foreground,
        ),
      ),
    );
  }
}

enum AuraBadgeTone { lavender, success, warning, danger, neutral }

/// Labelled text field with inline validation messaging.
class AuraField extends StatelessWidget {
  const AuraField({
    super.key,
    required this.label,
    required this.child,
    this.hint,
    this.error,
    this.required = false,
  });

  final String label;
  final Widget child;
  final String? hint;
  final String? error;
  final bool required;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        RichText(
          text: TextSpan(
            text: label,
            style: AuraText.label,
            children: [
              if (required)
                const TextSpan(
                  text: ' *',
                  style: TextStyle(color: AuraColors.destructive),
                ),
            ],
          ),
        ),
        const SizedBox(height: 6),
        child,
        if (hint != null && error == null) ...[
          const SizedBox(height: 5),
          Text(hint!, style: AuraText.tiny),
        ],
        if (error != null) ...[
          const SizedBox(height: 5),
          Text(
            error!,
            style: AuraText.tiny.copyWith(
              color: AuraColors.destructive,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ],
    );
  }
}

/// Themed text input matching the web form styling.
class AuraInput extends StatelessWidget {
  const AuraInput({
    super.key,
    this.controller,
    this.placeholder,
    this.obscureText = false,
    this.keyboardType,
    this.maxLines = 1,
    this.maxLength,
    this.onChanged,
    this.autofillHints,
    this.textCapitalization = TextCapitalization.none,
  });

  final TextEditingController? controller;
  final String? placeholder;
  final bool obscureText;
  final TextInputType? keyboardType;
  final int maxLines;
  final int? maxLength;
  final ValueChanged<String>? onChanged;
  final Iterable<String>? autofillHints;
  final TextCapitalization textCapitalization;

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      obscureText: obscureText,
      keyboardType: keyboardType,
      maxLines: maxLines,
      maxLength: maxLength,
      onChanged: onChanged,
      autofillHints: autofillHints,
      textCapitalization: textCapitalization,
      style: const TextStyle(
        fontFamily: 'Manrope',
        fontSize: 15,
        color: AuraColors.foreground,
      ),
      decoration: InputDecoration(
        hintText: placeholder,
        hintStyle: AuraText.bodyMuted.copyWith(
          color: AuraColors.mutedForeground.withValues(alpha: 0.6),
        ),
        counterText: '',
        filled: true,
        fillColor: AuraColors.card,
        contentPadding: EdgeInsets.symmetric(
          horizontal: AuraSpace.lg,
          vertical: maxLines > 1 ? AuraSpace.md : 0,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AuraRadius.md),
          borderSide: const BorderSide(color: AuraColors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AuraRadius.md),
          borderSide: const BorderSide(color: AuraColors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AuraRadius.md),
          borderSide: const BorderSide(color: AuraColors.lavender, width: 1.5),
        ),
      ),
    );
  }
}

/// Inline error banner.
class AuraErrorBanner extends StatelessWidget {
  const AuraErrorBanner(this.message, {super.key});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AuraSpace.md),
      decoration: BoxDecoration(
        color: AuraColors.destructive.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(AuraRadius.md),
        border: Border.all(
          color: AuraColors.destructive.withValues(alpha: 0.2),
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(
            Icons.error_outline,
            size: 18,
            color: AuraColors.destructive,
          ),
          const SizedBox(width: AuraSpace.sm),
          Expanded(
            child: Text(
              message,
              style: AuraText.small.copyWith(color: AuraColors.destructive),
            ),
          ),
        ],
      ),
    );
  }
}

/// Informational callout, used for safety and scope notes.
class AuraNotice extends StatelessWidget {
  const AuraNotice({
    super.key,
    required this.message,
    this.icon = Icons.info_outline,
    this.tone = AuraNoticeTone.info,
  });

  final String message;
  final IconData icon;
  final AuraNoticeTone tone;

  @override
  Widget build(BuildContext context) {
    final (background, border, accent) = switch (tone) {
      AuraNoticeTone.info => (
        AuraColors.background,
        AuraColors.border,
        AuraColors.accentForeground,
      ),
      AuraNoticeTone.warning => (
        AuraColors.secondaryForeground.withValues(alpha: 0.07),
        AuraColors.secondaryForeground.withValues(alpha: 0.25),
        AuraColors.secondaryForeground,
      ),
      AuraNoticeTone.success => (
        AuraColors.skyStrong.withValues(alpha: 0.07),
        AuraColors.skyStrong.withValues(alpha: 0.2),
        AuraColors.skyStrong,
      ),
    };

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AuraSpace.md),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(AuraRadius.md),
        border: Border.all(color: border),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: accent),
          const SizedBox(width: AuraSpace.sm),
          Expanded(
            child: Text(
              message,
              style: AuraText.small.copyWith(color: AuraColors.mutedForeground),
            ),
          ),
        ],
      ),
    );
  }
}

enum AuraNoticeTone { info, warning, success }

/// Section heading with an optional subtitle.
class AuraSectionTitle extends StatelessWidget {
  const AuraSectionTitle({
    super.key,
    required this.title,
    this.subtitle,
    this.trailing,
  });

  final String title;
  final String? subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: AuraText.h3),
              if (subtitle != null) ...[
                const SizedBox(height: 2),
                Text(subtitle!, style: AuraText.small),
              ],
            ],
          ),
        ),
        ?trailing,
      ],
    );
  }
}

/// Empty state that explains what will appear rather than just saying "none".
class AuraEmptyState extends StatelessWidget {
  const AuraEmptyState({
    super.key,
    required this.title,
    required this.description,
    this.icon = Icons.spa_outlined,
  });

  final String title;
  final String description;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AuraSpace.xxl),
      decoration: BoxDecoration(
        color: AuraColors.lavenderSoft.withValues(alpha: 0.6),
        borderRadius: BorderRadius.circular(AuraRadius.lg),
        border: Border.all(color: AuraColors.border),
      ),
      child: Column(
        children: [
          Icon(icon, size: 28, color: AuraColors.lavender),
          const SizedBox(height: AuraSpace.md),
          Text(title, style: AuraText.h3, textAlign: TextAlign.center),
          const SizedBox(height: AuraSpace.xs),
          Text(description, style: AuraText.small, textAlign: TextAlign.center),
        ],
      ),
    );
  }
}

/// Placeholder used while a query is in flight.
class AuraSkeleton extends StatelessWidget {
  const AuraSkeleton({super.key, this.height = 80});

  final double height;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: height,
      width: double.infinity,
      decoration: BoxDecoration(
        color: AuraColors.lavenderSoft,
        borderRadius: BorderRadius.circular(AuraRadius.md),
      ),
    );
  }
}

/// Circular avatar with initials fallback.
class AuraAvatar extends StatelessWidget {
  const AuraAvatar({
    super.key,
    required this.name,
    this.size = 42,
    this.imageUrl,
  });

  final String name;
  final double size;

  /// Remote avatar. Falls back to the initial when null or while loading.
  final String? imageUrl;

  @override
  Widget build(BuildContext context) {
    final initial = name.trim().isEmpty ? 'A' : name.trim()[0].toUpperCase();
    final fallback = Container(
      decoration: const BoxDecoration(
        color: AuraColors.lavenderSoft,
        shape: BoxShape.circle,
      ),
      alignment: Alignment.center,
      child: Text(
        initial,
        style: TextStyle(
          fontFamily: 'Manrope',
          fontSize: size * 0.38,
          fontWeight: FontWeight.w700,
          color: AuraColors.accentForeground,
        ),
      ),
    );

    final url = imageUrl;
    return SizedBox(
      width: size,
      height: size,
      child: ClipOval(
        child: url == null || url.isEmpty
            ? fallback
            : Image.network(
                url,
                width: size,
                height: size,
                fit: BoxFit.cover,
                // A broken or slow image must not leave a blank circle: the
                // initial is shown until the bytes arrive, and again on error.
                loadingBuilder: (context, child, progress) =>
                    progress == null ? child : fallback,
                errorBuilder: (_, _, _) => fallback,
              ),
      ),
    );
  }
}

/// Ambient blob backdrop. Place behind content to recreate the web hero wash.
class AuraBackdrop extends StatelessWidget {
  const AuraBackdrop({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Positioned(
          top: -140,
          left: -120,
          child: _Blob(color: AuraColors.lavender, size: 340),
        ),
        Positioned(
          top: 40,
          right: -140,
          child: _Blob(color: AuraColors.sky, size: 300),
        ),
        child,
      ],
    );
  }
}

class _Blob extends StatelessWidget {
  const _Blob({required this.color, required this.size});

  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: RadialGradient(
            colors: [color.withValues(alpha: 0.5), color.withValues(alpha: 0)],
          ),
        ),
      ),
    );
  }
}

/// Gradient-emphasis heading, mirroring `.text-aura` on the web.
class AuraGradientHeading extends StatelessWidget {
  const AuraGradientHeading({
    super.key,
    required this.solid,
    this.emphasis,
    this.style,
    this.textAlign = TextAlign.start,
  });

  final String solid;
  final String? emphasis;
  final TextStyle? style;
  final TextAlign textAlign;

  @override
  Widget build(BuildContext context) {
    final base = style ?? AuraText.display;
    final accent = base.copyWith(
      fontStyle: FontStyle.italic,
      color: AuraColors.primary,
      shadows: null,
    );

    if (emphasis == null) {
      return Text(solid, style: base, textAlign: textAlign);
    }

    return RichText(
      textAlign: textAlign,
      text: TextSpan(
        style: base,
        children: [
          TextSpan(text: solid),
          const TextSpan(text: ' '),
          WidgetSpan(
            alignment: PlaceholderAlignment.baseline,
            baseline: TextBaseline.alphabetic,
            child: ShaderMask(
              blendMode: BlendMode.srcIn,
              shaderCallback: (bounds) =>
                  AuraColors.primaryGradient.createShader(bounds),
              child: Text(emphasis!, style: accent),
            ),
          ),
        ],
      ),
    );
  }
}

/// Frosted surface that sits above the blob backdrop.
class AuraGlassCard extends StatelessWidget {
  const AuraGlassCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(AuraSpace.lg),
  });

  final Widget child;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: AuraColors.card.withValues(alpha: 0.86),
        borderRadius: BorderRadius.circular(AuraRadius.lg),
        border: Border.all(color: AuraColors.border),
        boxShadow: AuraShadow.card,
      ),
      child: child,
    );
  }
}

/// Small uppercase pill used above headings.
class AuraEyebrow extends StatelessWidget {
  const AuraEyebrow(this.label, {super.key});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: AuraColors.card.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(AuraRadius.pill),
        border: Border.all(color: AuraColors.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: const BoxDecoration(
              color: AuraColors.primary,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 8),
          Text(label, style: AuraText.eyebrow),
        ],
      ),
    );
  }
}

/// Section header with an eyebrow, gradient-emphasis title and supporting copy.
/// Mirrors `SectionHeading` on the web so both products read identically.
class AuraSectionHeader extends StatelessWidget {
  const AuraSectionHeader({
    super.key,
    this.eyebrow,
    required this.title,
    this.emphasis,
    this.description,
    this.align = TextAlign.start,
  });

  final String? eyebrow;
  final String title;
  final String? emphasis;
  final String? description;
  final TextAlign align;

  @override
  Widget build(BuildContext context) {
    final centered = align == TextAlign.center;

    return Column(
      crossAxisAlignment: centered
          ? CrossAxisAlignment.center
          : CrossAxisAlignment.start,
      children: [
        if (eyebrow != null) AuraEyebrow(eyebrow!),
        const SizedBox(height: 10),
        AuraGradientHeading(
          solid: title,
          emphasis: emphasis,
          style: AuraText.h2,
          textAlign: align,
        ),
        if (description != null) ...[
          const SizedBox(height: 6),
          Text(description!, style: AuraText.small, textAlign: align),
        ],
      ],
    );
  }
}

/// A single numbered step, drawn to match the web "How AuraCare Works" pattern.
class AuraStepRow extends StatelessWidget {
  const AuraStepRow({
    super.key,
    required this.step,
    required this.title,
    required this.description,
    this.isLast = false,
  });

  final String step;
  final String title;
  final String description;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            children: [
              Container(
                width: 38,
                height: 38,
                alignment: Alignment.center,
                decoration: const BoxDecoration(
                  gradient: AuraColors.primaryGradient,
                  shape: BoxShape.circle,
                  boxShadow: AuraShadow.glow,
                ),
                child: Text(
                  step,
                  style: const TextStyle(
                    fontFamily: 'Manrope',
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: AuraColors.primaryForeground,
                  ),
                ),
              ),
              if (!isLast)
                Expanded(
                  child: Container(
                    width: 2,
                    margin: const EdgeInsets.symmetric(vertical: 6),
                    color: AuraColors.border,
                  ),
                ),
            ],
          ),
          const SizedBox(width: AuraSpace.md),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: isLast ? 0 : AuraSpace.lg),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: AuraText.h3),
                  const SizedBox(height: 3),
                  Text(description, style: AuraText.small),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Key metric tile used on dashboards and profile screens.
class AuraStatTile extends StatelessWidget {
  const AuraStatTile({
    super.key,
    required this.label,
    required this.value,
    this.icon,
    this.hint,
  });

  final String label;
  final String value;
  final IconData? icon;
  final String? hint;

  @override
  Widget build(BuildContext context) {
    return AuraCard(
      padding: const EdgeInsets.all(AuraSpace.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 18, color: AuraColors.accentForeground),
            const SizedBox(height: AuraSpace.sm),
          ],
          Text(value, style: AuraText.h2),
          const SizedBox(height: 2),
          Text(label, style: AuraText.tiny),
          if (hint != null) ...[
            const SizedBox(height: 2),
            Text(hint!, style: AuraText.tiny),
          ],
        ],
      ),
    );
  }
}

/// AuraCare brand mark — gradient tile, inset ring and centre dot.
///
/// Geometry mirrors `AuraMark` on the web at the same proportions, so the
/// mark is identical across the website, admin panel and this app.
class AuraMark extends StatelessWidget {
  const AuraMark({super.key, this.size = 36});

  final double size;

  @override
  Widget build(BuildContext context) {
    final scale = size / 36;

    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        gradient: AuraColors.primaryGradient,
        borderRadius: BorderRadius.circular(24 * scale),
        boxShadow: AuraShadow.glow,
      ),
      alignment: Alignment.center,
      child: Stack(
        alignment: Alignment.center,
        children: [
          Container(
            width: size - (12 * scale),
            height: size - (12 * scale),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20 * scale),
              border: Border.all(
                color: AuraColors.primaryForeground.withValues(alpha: 0.7),
                width: (2 * scale).clamp(1.25, 4),
              ),
            ),
          ),
          Container(
            width: 10 * scale,
            height: 10 * scale,
            decoration: const BoxDecoration(
              color: AuraColors.primaryForeground,
              shape: BoxShape.circle,
            ),
          ),
        ],
      ),
    );
  }
}

/// Mark plus wordmark, matching the web lockup proportions.
class AuraLockup extends StatelessWidget {
  const AuraLockup({
    super.key,
    this.size = 36,
    this.wordmark = true,
    this.color = AuraColors.foreground,
  });

  final double size;
  final bool wordmark;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        AuraMark(size: size),
        if (wordmark) ...[
          const SizedBox(width: 10),
          Text(
            'AuraCare',
            style: TextStyle(
              fontFamily: 'Fraunces',
              fontSize: size * 0.66,
              fontWeight: FontWeight.w600,
              letterSpacing: -0.3,
              color: color,
              height: 1,
            ),
          ),
        ],
      ],
    );
  }
}
