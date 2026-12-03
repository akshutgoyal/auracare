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
        color: color ?? AuraColors.white,
        borderRadius: BorderRadius.circular(AuraRadius.lg),
        border: Border.all(color: borderColor ?? AuraColors.lavenderBorder),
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
          AuraColors.lavenderDeep,
          AuraColors.white,
          null,
        ),
      AuraButtonVariant.secondary => (
          AuraColors.white,
          AuraColors.plum,
          AuraColors.lavenderBorder,
        ),
      AuraButtonVariant.ghost => (
          Colors.transparent,
          AuraColors.plum,
          null,
        ),
      AuraButtonVariant.danger => (
          AuraColors.danger,
          AuraColors.white,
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
                  fontFamily: 'Inter',
                  fontSize: 14.5,
                  fontWeight: FontWeight.w600,
                  color: foreground,
                ),
              ),
            ],
          );

    return Opacity(
      opacity: disabled && !isLoading ? 0.5 : 1,
      child: SizedBox(
        width: expand ? double.infinity : null,
        height: 50,
        child: Material(
          color: background,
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
      AuraBadgeTone.lavender => (AuraColors.lavenderSoft, AuraColors.lavenderDeep),
      AuraBadgeTone.success => (
          AuraColors.success.withValues(alpha: 0.12),
          AuraColors.success
        ),
      AuraBadgeTone.warning => (
          AuraColors.warning.withValues(alpha: 0.14),
          AuraColors.warning
        ),
      AuraBadgeTone.danger => (
          AuraColors.danger.withValues(alpha: 0.12),
          AuraColors.danger
        ),
      AuraBadgeTone.neutral => (AuraColors.lilac, AuraColors.muted),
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
          fontFamily: 'Inter',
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
                  style: TextStyle(color: AuraColors.danger),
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
              color: AuraColors.danger,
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
        fontFamily: 'Inter',
        fontSize: 15,
        color: AuraColors.plum,
      ),
      decoration: InputDecoration(
        hintText: placeholder,
        hintStyle: AuraText.bodyMuted.copyWith(color: AuraColors.muted.withValues(alpha: 0.6)),
        counterText: '',
        filled: true,
        fillColor: AuraColors.white,
        contentPadding: EdgeInsets.symmetric(
          horizontal: AuraSpace.lg,
          vertical: maxLines > 1 ? AuraSpace.md : 0,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AuraRadius.md),
          borderSide: const BorderSide(color: AuraColors.lavenderBorder),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AuraRadius.md),
          borderSide: const BorderSide(color: AuraColors.lavenderBorder),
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
        color: AuraColors.danger.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(AuraRadius.md),
        border: Border.all(color: AuraColors.danger.withValues(alpha: 0.2)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.error_outline, size: 18, color: AuraColors.danger),
          const SizedBox(width: AuraSpace.sm),
          Expanded(
            child: Text(
              message,
              style: AuraText.small.copyWith(color: AuraColors.danger),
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
          AuraColors.lavenderFaint,
          AuraColors.lavenderBorder,
          AuraColors.lavenderDeep,
        ),
      AuraNoticeTone.warning => (
          AuraColors.warning.withValues(alpha: 0.07),
          AuraColors.warning.withValues(alpha: 0.25),
          AuraColors.warning,
        ),
      AuraNoticeTone.success => (
          AuraColors.success.withValues(alpha: 0.07),
          AuraColors.success.withValues(alpha: 0.2),
          AuraColors.success,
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
              style: AuraText.small.copyWith(color: AuraColors.ink),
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
        color: AuraColors.lilac.withValues(alpha: 0.6),
        borderRadius: BorderRadius.circular(AuraRadius.lg),
        border: Border.all(color: AuraColors.lavenderBorder),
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
  const AuraAvatar({super.key, required this.name, this.size = 42});

  final String name;
  final double size;

  @override
  Widget build(BuildContext context) {
    final initial = name.trim().isEmpty ? 'A' : name.trim()[0].toUpperCase();
    return Container(
      width: size,
      height: size,
      decoration: const BoxDecoration(
        color: AuraColors.lavenderSoft,
        shape: BoxShape.circle,
      ),
      alignment: Alignment.center,
      child: Text(
        initial,
        style: TextStyle(
          fontFamily: 'Inter',
          fontSize: size * 0.38,
          fontWeight: FontWeight.w700,
          color: AuraColors.lavenderDeep,
        ),
      ),
    );
  }
}
